document.addEventListener('DOMContentLoaded', () => {

    // ---- NAVIGATION LOGIC ----
    const navItems = document.querySelectorAll('.nav-item');
    const ctaBtns = document.querySelectorAll('.cta-btn');
    const pageSections = document.querySelectorAll('.page-section');
    
    // Function to change active page
    function navigateToPage(targetId) {
        if (!targetId) return;

        // Update nav links
        navItems.forEach(item => {
            if (item.getAttribute('data-target') === targetId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Show target section, hide others
        pageSections.forEach(section => {
            if (section.id === targetId) {
                section.classList.add('active');
            } else {
                section.classList.remove('active');
            }
        });

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Handle initial hash check on load
    const currentHash = window.location.hash.replace('#', '');
    if (currentHash) {
        const validSection = document.getElementById(currentHash);
        if (validSection && validSection.classList.contains('page-section')) {
            navigateToPage(currentHash);
        }
    }

    // Handle hash changes (back/forward browser buttons)
    window.addEventListener('hashchange', () => {
        const newHash = window.location.hash.replace('#', '');
        if (newHash) {
            navigateToPage(newHash);
        }
    });

    // Nav click handlers
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            // No preventDefault here so the hash updates in the URL naturally
            const targetId = item.getAttribute('data-target');
            navigateToPage(targetId);
        });
    });

    // CTA button handlers
    ctaBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            // We can prevent default here or not, but navigateToPage is still needed
            const targetId = btn.getAttribute('data-target');
            if (targetId) {
                window.location.hash = targetId; // Manually update hash for CTA buttons
                navigateToPage(targetId);
            }
        });
    });


    // ---- FILE UPLOAD & EXTRACTION LOGIC ----
    const form = document.getElementById('extraction-form');
    const imageInput = document.getElementById('imageUpload');
    const fileChosenText = document.getElementById('file-chosen-text');
    const wrapper = document.querySelector('.file-upload-wrapper');
    const submitBtn = document.getElementById('submit-btn');
    const btnText = submitBtn.querySelector('.btn-text');
    const loader = submitBtn.querySelector('.loader');
    const statusMessage = document.getElementById('status-message');
    
    const emptyState = document.getElementById('empty-state');
    const resultsContent = document.getElementById('results-content');
    const resultsTableBody = document.querySelector('#results-table tbody');

    // Latest Result Elements
    const latestResultSection = document.getElementById('latest-result-section');
    const latestResultTableBody = document.querySelector('#latest-result-table tbody');
    const latestRawTextContainer = document.getElementById('latest-raw-text-container');

    // Reports Table Elements
    const reportsEmptyState = document.getElementById('reports-empty-state');
    const reportsContent = document.getElementById('reports-content');
    const reportsTableBody = document.querySelector('#reports-table tbody');

    // Drag and drop styles
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        wrapper.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        wrapper.addEventListener(eventName, () => wrapper.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        wrapper.addEventListener(eventName, () => wrapper.classList.remove('dragover'), false);
    });

    wrapper.addEventListener('drop', (e) => {
        let dt = e.dataTransfer;
        let files = dt.files;
        imageInput.files = files;
        updateFileText();
    });

    // Update file input text when a file is selected via browse
    imageInput.addEventListener('change', updateFileText);

    function updateFileText() {
        if (imageInput.files.length > 0) {
            fileChosenText.textContent = imageInput.files[0].name;
            fileChosenText.style.color = 'var(--primary-color)';
        } else {
            fileChosenText.textContent = 'Drag & drop or click to browse';
            fileChosenText.style.color = 'var(--text-primary)';
        }
    }

    // Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const file = imageInput.files[0];
        const driveLink = document.getElementById('driveLink').value.trim();

        if (!file && !driveLink) {
            showStatus('Please upload an image or provide a Google Drive link.', 'error');
            return;
        }

        // UI Loading state
        setLoading(true);
        hideStatus();

        try {
            const formData = new FormData();
            if (file) {
                formData.append('image', file);
            }
            if (driveLink) {
                formData.append('driveLink', driveLink);
            }

            const response = await fetch('/api/extract', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || 'Failed to process certificate.');
            }

            showStatus('Extraction successful!', 'success');
            
            // Add to tables
            addResultToTable(result);
            showLatestResult(result);
            
            // Refresh analytics data
            fetchAllRecords();
            
            // Wait 3 seconds to clear form and message
            setTimeout(() => {
                hideStatus();
                form.reset();
                updateFileText();
            }, 3000);

        } catch (error) {
            showStatus(error.message, 'error');
        } finally {
            setLoading(false);
        }
    });

    let loadingInterval;
    const loadingMessages = [
        "Analyzing image...",
        "Extracting raw OCR text...",
        "AI is processing details...",
        "Identifying high achievers...",
        "Almost done..."
    ];

    function setLoading(isLoading) {
        submitBtn.disabled = isLoading;
        if (isLoading) {
            loader.style.display = 'block';
            submitBtn.style.opacity = '0.8';
            submitBtn.style.cursor = 'not-allowed';
            submitBtn.classList.remove('btn-glow');
            
            btnText.style.display = 'block';
            btnText.textContent = loadingMessages[0];
            let msgIdx = 1;
            loadingInterval = setInterval(() => {
                if(msgIdx < loadingMessages.length) {
                    btnText.textContent = loadingMessages[msgIdx];
                    msgIdx++;
                }
            }, 3500); // Update text every 3.5 seconds
        } else {
            clearInterval(loadingInterval);
            btnText.textContent = "Extract Data Now";
            btnText.style.display = 'block';
            loader.style.display = 'none';
            submitBtn.style.opacity = '1';
            submitBtn.style.cursor = 'pointer';
            submitBtn.classList.add('btn-glow');
        }
    }

    function showStatus(text, type) {
        statusMessage.textContent = text;
        statusMessage.className = `status-message status-${type}`;
        statusMessage.classList.remove('hidden');
    }

    function hideStatus() {
        statusMessage.classList.add('hidden');
    }

    function addResultToTable(result) {
        const data = result.data;
        
        // Hide empty state, show results
        emptyState.classList.add('hidden');
        resultsContent.classList.remove('hidden');
        
        // Append row to HTML table
        const tr = document.createElement('tr');
        
        tr.innerHTML = `
            <td><strong>${escapeHTML(data.Name_of_Student)}</strong></td>
            <td>${escapeHTML(data.Activity_Event)}</td>
            <td>${escapeHTML(data.Organized_by)}</td>
            <td><span class="badge-mini">${escapeHTML(data.Domain)}</span></td>
            <td>${escapeHTML(data.From_Date)}</td>
            <td>${escapeHTML(data.To_Date)}</td>
            <td>${escapeHTML(data.Venue || 'N/A')}</td>
            <td>${escapeHTML(data.Level || 'N/A')}</td>
            <td>${data.Google_Drive_Link && data.Google_Drive_Link !== 'N/A' ? `<a href="${escapeHTML(data.Google_Drive_Link)}" target="_blank" style="color:var(--primary-color);">Link</a>` : 'N/A'}</td>
            <td><span class="achievement-badge">${escapeHTML(data.Achievement)}</span></td>
        `;
        
        // Prepend so newest is on top
        if (resultsTableBody.firstChild) {
            resultsTableBody.insertBefore(tr, resultsTableBody.firstChild);
        } else {
            resultsTableBody.appendChild(tr);
        }

        // Check if High Achiever to add to Special Report
        if (isHighAchiever(data.Achievement) || isHighAchiever(data.Details)) {
            addResultToReportTable(data);
        }
    }

    function showLatestResult(result) {
        const data = result.data;
        latestResultSection.classList.remove('hidden');
        
        // Clear previous latest result
        latestResultTableBody.innerHTML = '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${escapeHTML(data.Name_of_Student)}</strong></td>
            <td>${escapeHTML(data.Activity_Event)}</td>
            <td>${escapeHTML(data.Organized_by)}</td>
            <td><span class="badge-mini">${escapeHTML(data.Domain)}</span></td>
            <td>${escapeHTML(data.From_Date)}</td>
            <td>${escapeHTML(data.To_Date)}</td>
            <td>${escapeHTML(data.Venue || 'N/A')}</td>
            <td>${escapeHTML(data.Level || 'N/A')}</td>
            <td><span style="display:inline-block; padding: 6px 12px; border-radius: 20px; background: rgba(16, 185, 129, 0.15); color: #059669; font-size: 0.8rem; font-weight: 700; border: 1px solid rgba(16,185,129,0.3)">${escapeHTML(data.Achievement)}</span></td>
        `;
        latestResultTableBody.appendChild(tr);

        // Add Raw Text below the mini-table
        latestRawTextContainer.innerHTML = '';
        let rawDiv = document.createElement('div');
        rawDiv.style.padding = '15px';
        rawDiv.style.background = 'rgba(0,0,0,0.03)';
        rawDiv.style.borderRadius = '12px';
        rawDiv.style.border = '1px solid var(--border-color)';
        rawDiv.style.fontFamily = 'monospace';
        rawDiv.style.whiteSpace = 'pre-wrap';
        rawDiv.style.fontSize = '0.85rem';
        rawDiv.style.color = 'var(--text-secondary)';
        
        rawDiv.innerHTML = `<strong>Raw OCR Output:</strong><br/>` + escapeHTML(result.rawText || 'No raw text provided.');
        latestRawTextContainer.appendChild(rawDiv);
    }

    function isHighAchiever(text) {
        if (!text || text === 'N/A') return false;
        const lower = text.toLowerCase();
        const keywords = ['merit', 'winner', 'excellence', '1st', 'first', '2nd', 'second', '3rd', 'third', 'gold', 'silver', 'bronze', 'distinction', 'rank', 'outstanding', 'best'];
        return keywords.some(keyword => lower.includes(keyword));
    }

    let topPerformersData = [];

    // Export Top Performers to Full Excel
    const exportTopBtn = document.getElementById('export-top-performers-btn');
    if (exportTopBtn) {
        exportTopBtn.addEventListener('click', async () => {
            if (topPerformersData.length === 0) {
                alert('No high achievers to export yet.');
                return;
            }

            // Generate using ExcelJS
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Top Performers');

            worksheet.columns = [
                { header: 'Sl. No.', key: 'Sl_No', width: 8 },
                { header: 'Name of Student', key: 'Name_of_Student', width: 25 },
                { header: 'Activity / Event', key: 'Activity_Event', width: 20 },
                { header: 'Details', key: 'Details', width: 35 },
                { header: 'Organized by', key: 'Organized_by', width: 25 },
                { header: 'From Date', key: 'From_Date', width: 12 },
                { header: 'To Date', key: 'To_Date', width: 12 },
                { header: 'Venue', key: 'Venue', width: 20 },
                { header: 'Level\n(State/National/International)', key: 'Level', width: 20 },
                { header: '(Google Drive Link)', key: 'Google_Drive_Link', width: 15 },
                { header: 'Achievement', key: 'Achievement', width: 20 }
            ];

            const headerRow = worksheet.getRow(1);
            headerRow.font = { bold: true, name: 'Times New Roman' };
            headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            headerRow.height = 40;
            
            headerRow.eachCell({ includeEmpty: true }, function(cell) {
                cell.border = {
                    top: {style:'medium'}, left: {style:'medium'},
                    bottom: {style:'medium'}, right: {style:'medium'}
                };
            });
            
            const achievementCell = worksheet.getCell('K1');
            achievementCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF5E35B1' }
            };
            achievementCell.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Times New Roman' };

            topPerformersData.forEach((data, index) => {
                const addedRow = worksheet.addRow([
                    index + 1,
                    data.Name_of_Student || 'N/A',
                    data.Activity_Event || 'N/A',
                    data.Details || 'N/A',
                    data.Organized_by || 'N/A',
                    data.From_Date || 'N/A',
                    data.To_Date || 'N/A',
                    data.Venue || 'N/A',
                    data.Level || 'N/A',
                    data.Google_Drive_Link || 'N/A',
                    data.Achievement || 'N/A'
                ]);

                addedRow.height = 35;
                addedRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                addedRow.font = { name: 'Times New Roman' };
                
                addedRow.eachCell({ includeEmpty: true }, function(cell, colNumber) {
                    cell.border = {
                        top: {style:'thin'}, left: {style:'medium'},
                        bottom: {style:'thin'}, right: {style:'medium'}
                    };
                    if (colNumber === 10 && cell.value && cell.value !== 'N/A') {
                        cell.value = { text: cell.value.toString(), hyperlink: cell.value.toString() };
                        cell.font = { color: { argb: 'FF0000FF' }, underline: true, name: 'Times New Roman' };
                    }
                });
            });

            // generate file using exceljs
            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Top_Performers_Report.xlsx';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        });
    }

    function addResultToReportTable(data) {
        topPerformersData.push(data); // save raw data for excel mapping

        reportsEmptyState.classList.add('hidden');
        reportsContent.classList.remove('hidden');

        const tr = document.createElement('tr');
        
        tr.innerHTML = `
            <td><strong>${escapeHTML(data.Name_of_Student)}</strong></td>
            <td><span class="achievement-badge alt">${escapeHTML(data.Achievement)}</span></td>
            <td><span class="badge-mini">${escapeHTML(data.Domain)}</span></td>
            <td>${escapeHTML(data.Activity_Event)}</td>
            <td>${escapeHTML(data.Organized_by)}</td>
        `;
        
        if (reportsTableBody.firstChild) {
            reportsTableBody.insertBefore(tr, reportsTableBody.firstChild);
        } else {
            reportsTableBody.appendChild(tr);
        }
    }

    // ---- ANALYTICS & MANAGEMENT LOGIC ----
    let allRecords = [];
    const studentSearchInput = document.getElementById('student-search');
    const suggestionsDropdown = document.getElementById('search-suggestions');
    const analyticsContent = document.getElementById('analytics-content');
    const analyticsEmpty = document.getElementById('analytics-empty');

    async function fetchAllRecords() {
        try {
            const response = await fetch('/api/records');
            allRecords = await response.json();
            console.log("Records loaded:", allRecords.length);
            
            // If we are on the history page, we could also populate it here
            // but for now let's focus on analytics
        } catch (error) {
            console.error("Failed to fetch records:", error);
        }
    }

    function setupAnalytics() {
        if (!studentSearchInput) return;

        studentSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            if (query.length < 1) {
                suggestionsDropdown.classList.add('hidden');
                return;
            }

            // Get unique student names
            const names = [...new Set(allRecords.map(r => r.Name_of_Student))];
            const matches = names.filter(name => name.toLowerCase().includes(query)).slice(0, 5);

            if (matches.length > 0) {
                suggestionsDropdown.innerHTML = '';
                matches.forEach(name => {
                    const div = document.createElement('div');
                    div.className = 'suggestion-item';
                    div.textContent = name;
                    div.onclick = () => {
                        studentSearchInput.value = name;
                        suggestionsDropdown.classList.add('hidden');
                        renderStudentProfile(name);
                    };
                    suggestionsDropdown.appendChild(div);
                });
                suggestionsDropdown.classList.remove('hidden');
            } else {
                suggestionsDropdown.classList.add('hidden');
            }
        });

        // Hide suggestions when clicking outside
        document.addEventListener('click', (e) => {
            if (e.target !== studentSearchInput) {
                suggestionsDropdown.classList.add('hidden');
            }
        });
    }

    function renderStudentProfile(studentName) {
        const studentRecords = allRecords.filter(r => r.Name_of_Student === studentName);
        if (studentRecords.length === 0) return;

        analyticsEmpty.classList.add('hidden');
        analyticsContent.classList.remove('hidden');

        // Header Info
        document.getElementById('profile-name').textContent = studentName;
        const initials = studentName.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
        document.getElementById('profile-initials').textContent = initials;
        
        // Stats
        const domains = studentRecords.map(r => r.Domain).filter(d => d !== 'N/A');
        const dominantDomain = domains.length > 0 ? mode(domains) : 'General';
        document.getElementById('profile-stats').textContent = `Total Credentials: ${studentRecords.length} | Primary Domain: ${dominantDomain}`;

        // Timeline
        const timelineContainer = document.getElementById('timeline-container');
        timelineContainer.innerHTML = '';
        
        // Sort by date (naive string sort, but better than nothing)
        const sortedRecords = [...studentRecords].sort((a, b) => new Date(b.From_Date) - new Date(a.From_Date));

        sortedRecords.forEach(record => {
            const item = document.createElement('div');
            item.className = 'timeline-item';
            item.innerHTML = `
                <div class="timeline-content">
                    <div class="timeline-date">${record.From_Date}</div>
                    <div class="timeline-title">${record.Activity_Event}</div>
                    <div class="timeline-org">${record.Organized_by}</div>
                </div>
            `;
            timelineContainer.appendChild(item);
        });

        // Evaluation Summary (Skills)
        const skillsSummary = document.getElementById('skills-summary');
        skillsSummary.innerHTML = '';

        // Group by Domain
        const domainGroups = {};
        studentRecords.forEach(r => {
            const d = r.Domain || 'General';
            if (!domainGroups[d]) domainGroups[d] = [];
            domainGroups[d].push(r);
        });

        Object.keys(domainGroups).forEach(domain => {
            const group = domainGroups[domain];
            
            const card = document.createElement('div');
            card.className = 'skill-domain-card';
            card.innerHTML = `
                <div class="skill-domain-title">
                    ${domain}
                </div>
                <div style="font-size: 0.85rem; color: var(--text-secondary);">
                    Based on ${group.length} certificate(s) including "${group[0].Activity_Event}"
                </div>
            `;
            skillsSummary.appendChild(card);
        });
    }

    function mode(arr) {
        return arr.sort((a,b) =>
              arr.filter(v => v===a).length
            - arr.filter(v => v===b).length
        ).pop();
    }

    // Initial load
    fetchAllRecords();
    setupAnalytics();

    function escapeHTML(str) {
        if (!str) return 'N/A';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }
});
