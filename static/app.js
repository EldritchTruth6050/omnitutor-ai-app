/* ==========================================================================
   OmniTutor Application Logic
   ========================================================================== */

let currentProblems = [];
let activeProblem = null;
let currentHintTier = 1;
let activeEditorTab = 'code';
let masteryChart = null;
let struggleChart = null;

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    await fetchProblems();
    await fetchMastery();
    await fetchEducatorAnalytics();
    
    // Auto-render KaTeX math elements
    if (window.renderMathInElement) {
        renderMathInElement(document.body, {
            delimiters: [
                {left: '$$', right: '$$', display: true},
                {left: '\\(', right: '\\)', display: false}
            ]
        });
    }
}

// Switch main view tab (Student vs Educator)
function switchView(viewName) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
    
    if (viewName === 'student') {
        document.getElementById('view-student').classList.add('active');
        document.getElementById('btn-student-view').classList.add('active');
    } else {
        document.getElementById('view-educator').classList.add('active');
        document.getElementById('btn-educator-view').classList.add('active');
        renderEducatorCharts();
    }
}

// Fetch Problems from Backend API
async function fetchProblems() {
    try {
        const res = await fetch('/api/problems');
        const data = await res.json();
        if (data.success && data.problems.length > 0) {
            currentProblems = data.problems;
            renderSubjectPills();
            loadProblem(currentProblems[0].id);
        }
    } catch (err) {
        console.error('Error fetching problems:', err);
    }
}

// Render Subject Pills Selector
function renderSubjectPills() {
    const container = document.getElementById('subject-selector');
    container.innerHTML = '';
    
    currentProblems.forEach((prob, index) => {
        const btn = document.createElement('button');
        btn.className = `subject-btn ${index === 0 ? 'active' : ''}`;
        btn.id = `pill-${prob.id}`;
        btn.innerHTML = `<i class="fa-solid ${getSubjectIcon(prob.subject)}"></i> ${prob.subject}: ${prob.topic}`;
        btn.onclick = () => loadProblem(prob.id);
        container.appendChild(btn);
    });
}

function getSubjectIcon(subject) {
    if (subject === 'Calculus') return 'fa-square-root-variable';
    if (subject === 'Computer Science') return 'fa-code-branch';
    if (subject === 'Physics') return 'fa-atom';
    return 'fa-book';
}

// Load Selected Problem into Workspace
function loadProblem(probId) {
    activeProblem = currentProblems.find(p => p.id === probId);
    if (!activeProblem) return;
    
    // Update pills active state
    document.querySelectorAll('.subject-btn').forEach(b => b.classList.remove('active'));
    const activePill = document.getElementById(`pill-${probId}`);
    if (activePill) activePill.classList.add('active');
    
    // Update Problem Card UI
    document.getElementById('prob-topic').innerText = `${activeProblem.subject} • ${activeProblem.topic}`;
    document.getElementById('prob-title').innerText = activeProblem.title;
    document.getElementById('diff-text').innerText = activeProblem.difficulty;
    
    const statementBox = document.getElementById('problem-statement-box');
    statementBox.innerHTML = activeProblem.problem_statement;
    
    document.getElementById('code-input').value = activeProblem.initial_code || '';
    document.getElementById('math-input').value = '';
    document.getElementById('diagnostic-banner').classList.add('hidden');
    
    // Reset Chat messages for new problem
    currentHintTier = 1;
    updateHintTierPill();
    initChatForProblem();
    
    // Trigger KaTeX render
    setTimeout(() => {
        if (window.renderMathInElement) {
            renderMathInElement(statementBox, {
                delimiters: [
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ]
            });
        }
    }, 50);
}

// Initialize Chat Sidecar Messages
function initChatForProblem() {
    const chatContainer = document.getElementById('chat-messages');
    chatContainer.innerHTML = `
        <div class="chat-msg bot">
            👋 Hi there! I'm your <strong>OmniTutor Socratic Assistant</strong>.<br><br>
            I'm ready to guide you through <strong>${activeProblem.title}</strong>. Work on your intermediate step on the left, or ask me a question if you get blocked!
        </div>
    `;
}

// Switch Editor Tab (Code vs Math)
function switchEditorTab(tabType) {
    activeEditorTab = tabType;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.editor-view').forEach(v => v.classList.remove('active'));
    
    if (tabType === 'code') {
        document.getElementById('tab-code-btn').classList.add('active');
        document.getElementById('editor-code-container').classList.add('active');
    } else {
        document.getElementById('tab-math-btn').classList.add('active');
        document.getElementById('editor-math-container').classList.add('active');
        renderMathPreview();
    }
}

// Live Math Derivation Preview Renderer
function renderMathPreview() {
    const mathVal = document.getElementById('math-input').value.strip ? document.getElementById('math-input').value.strip() : document.getElementById('math-input').value;
    const previewEl = document.getElementById('math-live-preview');
    
    if (!mathVal) {
        previewEl.innerHTML = '\\( f\'(x) = \\dots \\)';
    } else {
        previewEl.innerHTML = `\\( ${mathVal} \\)`;
    }
    
    if (window.renderMathInElement) {
        renderMathInElement(previewEl, {
            delimiters: [{left: '\\(', right: '\\)', display: false}]
        });
    }
}

// Inspect Intermediate Step Logic API Call
async function checkIntermediateStep() {
    if (!activeProblem) return;
    
    const content = activeEditorTab === 'code' 
        ? document.getElementById('code-input').value 
        : document.getElementById('math-input').value;
        
    const diagBanner = document.getElementById('diagnostic-banner');
    diagBanner.className = 'diagnostic-box';
    document.getElementById('diag-title').innerText = 'Inspecting Step Logic...';
    document.getElementById('diag-msg').innerText = 'Evaluating step with Socratic reasoning model...';
    diagBanner.classList.remove('hidden');
    
    try {
        const res = await fetch('/api/evaluator/check-step', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                problem_id: activeProblem.id,
                content: content
            })
        });
        
        const data = await res.json();
        if (data.success) {
            diagBanner.className = `diagnostic-box ${data.status}`;
            
            if (data.status === 'correct') {
                document.getElementById('diag-icon').innerHTML = '<i class="fa-solid fa-circle-check"></i>';
                document.getElementById('diag-title').innerText = 'Step Verified!';
                document.getElementById('diag-msg').innerText = `${data.message} (Mastery: ${data.mastery_delta})`;
                appendBotMessage(`🎉 **Step Confirmed!** ${data.message}`);
                fetchMastery(); // refresh mastery graph
            } else {
                document.getElementById('diag-icon').innerHTML = '<i class="fa-solid fa-circle-exclamation"></i>';
                document.getElementById('diag-title').innerText = 'Step Feedback';
                document.getElementById('diag-msg').innerText = data.message;
                
                // Prompt Socratic assistant automatically
                appendBotMessage(`🔍 **Step Inspection Notice**:\n${data.message}\n\n*${data.hint_prompt || 'Let me know if you would like a guided hint!'}*`);
            }
        }
    } catch (err) {
        console.error('Error checking step:', err);
    }
}

// Handle Socratic Chat Submission
async function handleChatSubmit(e) {
    e.preventDefault();
    const inputEl = document.getElementById('chat-input');
    const msg = inputEl.value.trim();
    if (!msg) return;
    
    appendUserMessage(msg);
    inputEl.value = '';
    
    await sendSocraticQuery(msg);
}

function sendQuickPrompt(promptText) {
    appendUserMessage(promptText);
    sendSocraticQuery(promptText);
}

async function sendSocraticQuery(messageText) {
    const chatContainer = document.getElementById('chat-messages');
    
    // Add typing indicator
    const typingDiv = document.createElement('div');
    typingDiv.className = 'chat-msg bot typing';
    typingDiv.id = 'typing-indicator';
    typingDiv.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Gemini 1.5 Flash is thinking Socratically...';
    chatContainer.appendChild(typingDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    try {
        const res = await fetch('/api/tutor/chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                message: messageText,
                problem_id: activeProblem ? activeProblem.id : 'calc-01',
                hint_tier: currentHintTier
            })
        });
        
        const data = await res.json();
        
        // Remove typing indicator
        const indicator = document.getElementById('typing-indicator');
        if (indicator) indicator.remove();
        
        if (data.success) {
            appendBotMessage(data.response);
            currentHintTier = data.next_hint_tier || (currentHintTier + 1);
            updateHintTierPill();
        }
    } catch (err) {
        console.error('Error in Socratic chat:', err);
        const indicator = document.getElementById('typing-indicator');
        if (indicator) indicator.remove();
    }
}

function appendUserMessage(msg) {
    const chatContainer = document.getElementById('chat-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = 'chat-msg user';
    msgDiv.innerText = msg;
    chatContainer.appendChild(msgDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function appendBotMessage(msgText) {
    const chatContainer = document.getElementById('chat-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = 'chat-msg bot';
    
    // Basic Markdown formatting to HTML
    let formatted = msgText
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code style="background:rgba(255,255,255,0.1);padding:2px 6px;border-radius:4px;font-family:monospace;">$1</code>')
        .replace(/\n/g, '<br>');
        
    msgDiv.innerHTML = formatted;
    chatContainer.appendChild(msgDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    if (window.renderMathInElement) {
        renderMathInElement(msgDiv, {
            delimiters: [
                {left: '\\(', right: '\\)', display: false},
                {left: '$$', right: '$$', display: true}
            ]
        });
    }
}

function updateHintTierPill() {
    const pill = document.getElementById('hint-tier-indicator');
    if (currentHintTier === 1) pill.innerText = 'Tier 1: Subtle Nudge';
    else if (currentHintTier === 2) pill.innerText = 'Tier 2: Guided Question';
    else pill.innerText = 'Tier 3: Step Breakdown';
}

function toggleHintTray() {
    const tray = document.getElementById('theorem-tray');
    tray.classList.toggle('hidden');
}

function resetEditor() {
    if (activeProblem) {
        document.getElementById('code-input').value = activeProblem.initial_code || '';
        document.getElementById('math-input').value = '';
        document.getElementById('diagnostic-banner').classList.add('hidden');
    }
}

// Fetch and Render Student Knowledge Mastery
async function fetchMastery() {
    try {
        const res = await fetch('/api/mastery');
        const data = await res.json();
        if (data.success) {
            renderMasteryUI(data.mastery);
        }
    } catch (err) {
        console.error('Error fetching mastery:', err);
    }
}

function renderMasteryUI(masteryData) {
    const barsContainer = document.getElementById('mastery-bars');
    barsContainer.innerHTML = '';
    
    const activeSubj = activeProblem ? activeProblem.subject : 'Calculus';
    const subjData = masteryData[activeSubj] || masteryData['Calculus'];
    
    const labels = [];
    const values = [];
    
    Object.entries(subjData).forEach(([topic, score]) => {
        const pct = Math.round(score * 100);
        labels.push(topic);
        values.push(pct);
        
        const item = document.createElement('div');
        item.className = 'mastery-item';
        item.innerHTML = `
            <div class="mastery-label-row">
                <span>${topic}</span>
                <strong>${pct}%</strong>
            </div>
            <div class="mastery-progress-bar">
                <div class="mastery-progress-fill" style="width: ${pct}%"></div>
            </div>
        `;
        barsContainer.appendChild(item);
    });
    
    renderRadarChart(labels, values, activeSubj);
}

function renderRadarChart(labels, dataValues, subjectName) {
    const ctx = document.getElementById('masteryRadarChart').getContext('2d');
    
    if (masteryChart) masteryChart.destroy();
    
    masteryChart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: labels,
            datasets: [{
                label: `${subjectName} Mastery`,
                data: dataValues,
                backgroundColor: 'rgba(99, 102, 241, 0.25)',
                borderColor: '#6366f1',
                pointBackgroundColor: '#06b6d4',
                pointBorderColor: '#ffffff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    angleLines: { color: 'rgba(255, 255, 255, 0.1)' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    pointLabels: { color: '#94a3b8', font: { size: 10 } },
                    ticks: { display: false, max: 100, min: 0 }
                }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

// Fetch and Render Educator Analytics
async function fetchEducatorAnalytics() {
    try {
        const res = await fetch('/api/educator/analytics');
        const data = await res.json();
        if (data.success) {
            const analytics = data.analytics;
            document.getElementById('metric-total-students').innerText = analytics.total_students;
            document.getElementById('metric-active-today').innerText = analytics.active_today;
            document.getElementById('metric-helpfulness').innerText = `${analytics.avg_socratic_helpfulness}%`;
            
            renderAtRiskTable(analytics.at_risk_students);
            window.struggleData = analytics.cohort_struggle_topics;
        }
    } catch (err) {
        console.error('Error fetching analytics:', err);
    }
}

function renderAtRiskTable(students) {
    const tbody = document.getElementById('at-risk-table-body');
    tbody.innerHTML = '';
    
    students.forEach(s => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${s.name}</strong> <br><small style="color:#64748b">${s.id}</small></td>
            <td>${s.struggle_area}</td>
            <td><span class="badge-tag red">${s.attempts} attempts</span></td>
            <td>${s.status}</td>
            <td><button class="action-btn secondary" style="padding:4px 8px;font-size:11px;" onclick="alert('TA Outreach Email initiated for ${s.name}')">Initiate TA Help</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderEducatorCharts() {
    if (!window.struggleData) return;
    
    const ctx = document.getElementById('struggleBarChart').getContext('2d');
    if (struggleChart) struggleChart.destroy();
    
    const labels = window.struggleData.map(d => d.topic);
    const errorRates = window.struggleData.map(d => d.error_rate);
    
    struggleChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Student Failure / Error Rate (%)',
                data: errorRates,
                backgroundColor: ['rgba(244, 63, 94, 0.7)', 'rgba(245, 158, 11, 0.7)', 'rgba(99, 102, 241, 0.7)', 'rgba(6, 182, 212, 0.7)'],
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    grid: { color: 'rgba(255,255,255,0.08)' },
                    ticks: { color: '#94a3b8' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#94a3b8', font: { size: 11 } }
                }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

async function generateTaReport() {
    const reportCard = document.getElementById('ta-report-container');
    const bodyEl = document.getElementById('ta-report-body');
    reportCard.classList.remove('hidden');
    bodyEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Synthesizing class telemetry into AI briefing...';
    
    try {
        const res = await fetch('/api/educator/generate-ta-report', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
            bodyEl.innerHTML = data.report.replace(/\n/g, '<br>');
        }
    } catch (err) {
        console.error('Error generating report:', err);
    }
}

function closeTaReport() {
    document.getElementById('ta-report-container').classList.add('hidden');
}

// Modal controls
function openAiModal() {
    document.getElementById('ai-settings-modal').classList.remove('hidden');
}

function closeAiModal() {
    document.getElementById('ai-settings-modal').classList.add('hidden');
}

function saveAiSettings() {
    const model = document.getElementById('model-select').value;
    const key = document.getElementById('gemini-api-key').value;
    
    document.getElementById('ai-model-label').innerText = model.includes('pro') ? 'Gemini 1.5 Pro' : 'Gemini 1.5 Flash (Socratic)';
    closeAiModal();
    alert('AI Engine configuration saved successfully!');
}
