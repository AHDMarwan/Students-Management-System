// ================= المتغيرات العامة =================
const token = localStorage.getItem('mbridge_token');
let allRecords = [];
let currentDailyStudents = {};
let allTeachersList = [];
let schoolInfo = {}; 
let currentSupervisorClasses = [];
let studentGenderMap = {};
const schoolYear = new Date().getMonth() > 6 ? `${new Date().getFullYear()} / ${new Date().getFullYear() + 1}` : `${new Date().getFullYear() - 1} / ${new Date().getFullYear()}`;
const monthsData = [
    { num: '09', name: 'شتنبر' }, { num: '10', name: 'أكتوبر' }, { num: '11', name: 'نونبر' }, 
    { num: '12', name: 'دجنبر' }, { num: '01', name: 'يناير' }, { num: '02', name: 'فبراير' }, 
    { num: '03', name: 'مارس' }, { num: '04', name: 'أبريل' }, { num: '05', name: 'ماي' }, 
    { num: '06', name: 'يونيو' }, { num: '07', name: 'يوليوز' }
];


// ================= الدوال المساعدة =================
function showAlert(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `${type === 'success' ? 'bg-green-600' : 'bg-red-600'} text-white px-6 py-3 rounded-xl shadow-2xl font-bold animate-bounce flex items-center gap-2`;
    toast.innerHTML = `<span>${type === 'success' ? '✅' : '❌'}</span> ${message}`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function getOfficialHeaderHTML(documentTitle = "", isCompact = false) {
    if (isCompact) {
        return `
            <div style="text-align: center; border-bottom: 1px solid black; padding-bottom: 3px; margin-bottom: 8px; direction: rtl; font-family: 'Cairo', sans-serif; line-height: 1.3;">
                <p style="margin: 0; font-size: 9px; font-weight: bold;">المملكة المغربية - وزارة التربية الوطنية</p>
                <p style="margin: 0; font-size: 8px;">الأكاديمية: ${schoolInfo.academy || '...'}</p>
                <p style="margin: 0; font-size: 8px;">المؤسسة: ${schoolInfo.name || '...'}</p>
                <h2 style="margin: 4px 0 0 0; font-size: 13px; font-weight: 900;">${documentTitle}</h2>
            </div>
        `;
    }
    return `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 15px; border-bottom: 2px solid black; padding-bottom: 10px; direction: rtl; font-family: 'Cairo', sans-serif;">
            <div style="text-align: right; font-size: 11px; line-height: 1.6; font-weight: bold;">
                <p style="margin: 0;">المملكة المغربية</p><p style="margin: 0;">وزارة التربية الوطنية</p>
                <p style="margin: 0;">الأكاديمية الجهوية: ${schoolInfo.academy || '...'}</p>
                <p style="margin: 0;">المؤسسة: ${schoolInfo.name || '...'}</p>
            </div>
            <div style="text-align: center; flex-grow: 1; display: flex; align-items: center; justify-content: center;">
                ${documentTitle ? `<h2 style="margin: 0; font-size: 18px; font-weight: 900; text-decoration: underline;">${documentTitle}</h2>` : ''}
            </div>
            <div style="text-align: left; font-size: 11px; line-height: 1.6; font-weight: bold;">
                <p style="margin: 0;">الموسم الدراسي: ${schoolYear}</p><p style="margin: 0;">التاريخ: ${new Date().toLocaleDateString('ar-MA')}</p>
            </div>
        </div>
    `;
}

async function apiCall(url, method = 'GET', body = null) {
    const options = { method, headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }};
    if (body) options.body = JSON.stringify(body);
    try {
        const res = await fetch(url, options);
        if (res.status === 401) location.href = 'login.html';
        return res.json();
    } catch(e) {
        console.error("API Error", e);
        return null;
    }
}

// ================= الإعداد والتهيئة =================
async function loadSchoolHeader() {
    const info = await apiCall('/api/admin/settings/school');
    if (info) schoolInfo = info;
}

async function init() {
    changeLanguage(currentLang); // Add this line
    if (!token) return location.href = 'login.html';
    await loadSchoolHeader(); 
    document.getElementById('weeklyDateSelect').valueAsDate = new Date();
    
    const user = await apiCall('/api/supervisor/me');
    if (user) {
        document.getElementById('supName').innerText = `الحارس العام: ${user.username}`;
        currentSupervisorClasses = user.assignedClasses;
        await reloadAttendanceData();
        loadTeacherAbsencesTable()
    }
}

async function reloadAttendanceData() {
    // جلب سجلات الغياب
    allRecords = await apiCall('/api/supervisor/attendance', 'POST', { classes: currentSupervisorClasses }) || [];
    await buildGenderMap();
    renderDailyTable(); 
    renderHistorySection(); 
    renderStatsSection(); 
    updateWeeklyClassDropdown();
  
}

async function buildGenderMap() {
    studentGenderMap = {};
    console.log("جاري بناء خريطة النوع للأقسام:", currentSupervisorClasses);
    
    for (const cls of currentSupervisorClasses) {
        const students = await apiCall(`/api/supervisor/students?className=${encodeURIComponent(cls)}`);
        if (students && Array.isArray(students)) {
            students.forEach(s => {
                if (s.massarCode) {
                    // تنظيف البيانات من المسافات لضمان دقة المقارنة
                    const gender = s.sex ? s.sex.trim() : "غير محدد";
                    studentGenderMap[s.massarCode.trim()] = gender;
                }
            });
        }
    }
    console.log("تم بناء الخريطة بنجاح. عدد التلاميذ:", Object.keys(studentGenderMap).length);
}

function switchTab(tab) {
    ['daily', 'teachers', 'stats', 'history', 'reports'].forEach(t => {
        document.getElementById(`section-${t}`).classList.toggle('hidden', tab !== t);
        const btn = document.getElementById(`tab-${t}`);
        if(btn) btn.className = tab === t ? 'flex-1 py-3 px-4 min-w-max rounded-lg font-bold tab-active transition' : 'flex-1 py-3 px-4 min-w-max rounded-lg font-bold text-gray-500 hover:bg-gray-100 transition';
    });
    
    // جلب التقارير عند فتح التبويب
    if(tab === 'reports') loadSupervisorReports();
}

// ================= تقارير السلوك (للحارس العام) =================
let cachedSupervisorReports = [];

async function loadSupervisorReports() {
    const tbody = document.getElementById('supervisorReportsBody');
    tbody.innerHTML = '<tr><td colspan="7" class="p-10 text-center font-bold text-gray-500 animate-pulse">جاري التحميل...</td></tr>';

    const data = await apiCall('/api/supervisor/behavior-reports', 'POST', { classes: currentSupervisorClasses });
    if (data) {
        cachedSupervisorReports = data;
        renderSupervisorReports(data);
    }
}

function renderSupervisorReports(reports) {
    const tbody = document.getElementById('supervisorReportsBody');
    if (reports.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="p-10 text-center text-gray-400 font-bold">لا توجد تقارير سلوك مسجلة حالياً.</td></tr>';
        return;
    }

    tbody.innerHTML = reports.map(r => `
        <tr class="hover:bg-indigo-50 transition border-b border-gray-50">
            <td class="p-4">
                <div class="font-bold text-gray-900">${r.studentName}</div>
                <div class="text-[11px] text-gray-500 font-mono">${r.massarCode}</div>
            </td>
            <td class="p-4 text-sm font-bold text-indigo-600">${r.className}</td>
            <td class="p-4 text-sm font-semibold text-gray-600">${r.teacherName}</td>
            <td class="p-4 text-sm text-gray-500">${r.date}</td>
            <td class="p-4 text-sm">
                <div class="max-w-[250px] break-words leading-relaxed">${r.behavior}</div>
            </td>
            <td class="p-4 text-sm text-center">
                <span class="bg-orange-100 text-orange-700 px-2 py-1 rounded-lg font-medium text-xs">
                    ${r.action || 'تمت الإحالة للإدارة'}
                </span>
            </td>
            <td class="p-4 text-center">
                <button onclick="reprintSupervisorReport('${r._id}')" 
                        class="bg-gray-800 text-white px-3 py-2 rounded-lg hover:bg-black transition flex items-center justify-center gap-2 text-xs mx-auto shadow-md">
                    <span>🖨️ طباعة</span>
                </button>
            </td>
        </tr>
    `).join('');
}

function filterSupervisorReports() {
    const term = document.getElementById('reportSearchInput').value.toLowerCase();
    const filtered = cachedSupervisorReports.filter(r => 
        r.studentName.toLowerCase().includes(term) || 
        r.massarCode.toLowerCase().includes(term) ||
        r.className.toLowerCase().includes(term)
    );
    renderSupervisorReports(filtered);
}

function reprintSupervisorReport(reportId) {
    const report = cachedSupervisorReports.find(r => r._id === reportId);
    if (!report) return showAlert('تعذر العثور على التقرير', 'error');

    // بناء القالب متطابق بنسبة 100% مع نسخة الأستاذ
    const printHtml = `
        <div class="report-paper" dir="rtl">
            ${getOfficialHeaderHTML('تقرير حول سلوك تلميذ')}

            <div style="margin-top: 20px; font-size: 15px; font-family: 'Cairo', sans-serif;">
                
                <div style="display: flex; justify-content: space-between; margin-bottom: 25px;">
                    <p style="margin: 0;"><strong>من الأستاذ(ة):</strong> <span style="font-size:16px;">${report.teacherName}</span></p>
                    <p style="margin: 0;"><strong>التاريخ:</strong> ${report.date}</p>
                </div>

                <p style="font-size: 18px; font-weight: 900; text-align: center; margin-bottom: 25px; border: 1px solid #000; padding: 10px; border-radius: 8px; background-color: #f9fafb;">
                    إلى السيد(ة) مدير(ة) المؤسسة / الحارس العام
                </p>

                <div style="background: #f8fafc; padding: 15px; border: 2px solid #e2e8f0; border-radius: 8px; margin-bottom: 30px;">
                    <table style="width: 100%; text-align: right;">
                        <tr>
                            <td style="padding: 5px;"><strong>الاسم الكامل:</strong> <span style="font-size: 16px; font-weight:bold;">${report.studentName}</span></td>
                            <td style="padding: 5px;"><strong>القسم:</strong> ${report.className}</td>
                            <td style="padding: 5px;"><strong>رقم مسار:</strong> <span style="font-family: monospace; font-size:14px;">${report.massarCode}</span></td>
                        </tr>
                    </table>
                </div>

                <div style="line-height: 2; text-align: justify;">
                    <p>سلام تام بوجود مولانا الإمام،</p>
                    <p>وبعد، علاقة بالموضوع المشار إليه أعلاه، يؤسفني أن أحيطكم علماً أنه بتاريخ <strong>${report.date}</strong>، وأثناء مزاولة عملي داخل الفصل، صدر عن التلميذ(ة) المذكور(ة) أعلاه السلوك التالي:</p>
                    
                    <div style="margin: 15px 20px; padding: 15px; border-right: 4px solid #dc2626; background: #fef2f2; font-weight: bold; border-radius: 4px;">
                        ${report.behavior}
                    </div>

                    <p>وبناءً عليه، وكإجراء أولي من طرفي، قمت بما يلي:</p>
                    <div style="margin: 15px 20px; padding: 15px; border-right: 4px solid #059669; background: #ecfdf5; font-weight: bold; border-radius: 4px;">
                        ${report.action || 'لم يتم اتخاذ إجراء وقتها، وتمت إحالة الأمر للإدارة لاتخاذ المتعين.'}
                    </div>

                    <p style="margin-top: 25px;">لذا، أرفع إليكم هذا التقرير قصد الاطلاع واتخاذ الإجراءات الإدارية والتربوية المناسبة في حق التلميذ(ة) المعني(ة) للحفاظ على السير العادي للدروس واحترام النظام الداخلي للمؤسسة.</p>
                    <p>وتقبلوا فائق الاحترام والتقدير.</p>
                </div>

                <div style="margin-top: 60px; display: flex; justify-content: space-between; padding: 0 40px;">
                    <div style="text-align: center;">
                        <p style="font-weight: 900; font-size: 16px; margin-bottom: 40px;">توقيع الأستاذ(ة)</p>
                        <p>........................</p>
                    </div>
                    <div style="text-align: center;">
                        <p style="font-weight: 900; font-size: 16px; margin-bottom: 40px;">توقيع الإدارة التربوية</p>
                        <p>........................</p>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('printBehaviorReportArea').innerHTML = printHtml;
    document.body.classList.add('print-mode-report');
    window.print();
    document.body.classList.remove('print-mode-report');
}

// ================= غياب الأساتذة (للحارس العام - مشاهدة فقط) =================

async function loadTeacherAbsencesTable() {
    const absences = await apiCall('/api/supervisor/teacher-absence');
    const tbody = document.getElementById('teacherAbsenceBody');
    
    if(!absences || absences.length === 0) { 
        tbody.innerHTML = '<tr><td colspan="4" class="p-6 text-center text-gray-400 font-bold">لم يتم تسجيل أي غياب للأساتذة من طرف الإدارة.</td></tr>'; 
        return; 
    }
    
    tbody.innerHTML = absences.map(a => `
        <tr class="border-b hover:bg-purple-50 transition">
            <td class="p-4 font-bold text-purple-900">${a.teacherName.split('(')[0]}</td>
            <td class="p-4 text-gray-600 font-mono">${a.date}</td>
            <td class="p-4 text-center"><span class="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-xs font-bold">${a.duration}</span></td>
            <td class="p-4 text-sm text-gray-500">${a.reason || '-'}</td>
        </tr>`).join('');
}

function printTeacherAbsenceLog() {
    const absences = document.getElementById('teacherAbsenceBody').innerHTML;
    if (absences.includes('لم يتم تسجيل أي غياب')) {
        return showAlert('لا توجد بيانات للطباعة', 'error');
    }

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html dir="rtl">
        <head>
            <title>سجل غياب الأساتذة</title>
            <style>
                body { font-family: 'Cairo', sans-serif; padding: 20px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 12px; text-align: right; }
                th { background-color: #f3f4f6; font-weight: bold; }
                .header { margin-bottom: 30px; }
            </style>
        </head>
        <body>
            ${getOfficialHeaderHTML('سجل غياب الأساتذة')}
            <table>
                <thead>
                    <tr><th>الأستاذ(ة)</th><th>التاريخ</th><th>المدة</th><th>المبرر / السبب</th></tr>
                </thead>
                <tbody>${absences}</tbody>
            </table>
            <div style="margin-top: 50px; text-align: left; padding-left: 50px;"><p>توقيع الإدارة التربوية</p></div>
            <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
        </body>
        </html>
    `);
    printWindow.document.close();
}
// ================= غياب الأساتذة =================
async function loadTeachersData() {
    allTeachersList = await apiCall('/api/supervisor/teachers');
    if(allTeachersList) document.getElementById('ta-teacher').innerHTML = '<option value="">-- اختر الأستاذ(ة) --</option>' + allTeachersList.map(t => `<option value="${t._id}">${t.username} (${t.subject})</option>`).join('');
    loadTeacherAbsencesTable();
}

function toggleAbsenceType() {
    const type = document.getElementById('ta-type').value;
    document.getElementById('col-hours').classList.toggle('hidden', type === 'days');
    document.getElementById('col-days').classList.toggle('hidden', type === 'hours');
    if(type === 'days') { document.getElementById('ta-reason').value = 'رخصة مرض'; handleReasonChange(); }
}

function handleReasonChange() {
    const reason = document.getElementById('ta-reason').value;
    const extraCol = document.getElementById('col-extra-info');
    const extraLabel = document.getElementById('extra-label');
    const extraInput = document.getElementById('ta-extra-text');
    const daysInput = document.getElementById('ta-duration-days');
    extraCol.classList.remove('hidden');
    
    if (reason === 'دورة تكوينية') { extraLabel.innerText = "موضوع الدورة"; extraInput.placeholder = "مثال: مهارات القرن 21"; extraInput.value = ""; }
    else if (reason === 'رخصة ولادة') { extraLabel.innerText = "ملاحظات"; extraInput.value = "رخصة ولادة"; document.getElementById('ta-type').value = 'days'; toggleAbsenceType(); daysInput.value = 90; }
    else if (reason === 'رخصة أخرى') { extraLabel.innerText = "نوع الرخصة"; extraInput.placeholder = "مثال: استثنائية للحج"; extraInput.value = ""; }
    else { extraCol.classList.add('hidden'); extraInput.value = ""; }
}

async function submitTeacherAbsence() {
    const teacherId = document.getElementById('ta-teacher').value;
    const selectElem = document.getElementById('ta-teacher');
    const teacherName = selectElem.options[selectElem.selectedIndex]?.text;
    const date = document.getElementById('ta-date').value;
    const type = document.getElementById('ta-type').value;
    const reason = document.getElementById('ta-reason').value;
    const extra = document.getElementById('ta-extra-text').value;
    let duration = type === 'hours' ? document.getElementById('ta-duration-hours').value : document.getElementById('ta-duration-days').value + " يوم";
    
    if(!teacherId || !date) return showAlert('المرجو اختيار الأستاذ والتاريخ', 'error');
    
    const finalReason = extra ? `${reason} (${extra})` : reason;
    const res = await apiCall('/api/supervisor/teacher-absence', 'POST', { teacherId, teacherName, date, duration, reason: finalReason });
    if(res && res.message) { showAlert("تم التسجيل بنجاح"); loadTeacherAbsencesTable(); document.getElementById('ta-extra-text').value = ''; document.getElementById('col-extra-info').classList.add('hidden'); }
}

async function loadTeacherAbsencesTable() {
    const absences = await apiCall('/api/supervisor/teacher-absence');
    const tbody = document.getElementById('teacherAbsenceBody');
    if(!absences || absences.length === 0) { tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-gray-400 font-bold">لم يتم تسجيل أي غياب للأساتذة.</td></tr>'; return; }
    tbody.innerHTML = absences.map(a => `
        <tr class="border-b hover:bg-purple-50 transition" id="row-${a._id}">
            <td class="p-3 font-bold text-purple-900">${a.teacherName.split('(')[0]}</td>
            <td class="p-3 text-gray-600">${a.date}</td>
            <td class="p-3"><span class="bg-indigo-100 text-indigo-700 px-2 py-1 rounded text-xs font-bold">${a.duration}</span></td>
            <td class="p-3 text-sm text-gray-500">${a.reason || '-'}</td>
            <td class="p-3 text-center space-x-reverse space-x-2">
                <button onclick="printTeacherTicket('${a._id}')" class="text-blue-600 hover:bg-blue-100 p-1 rounded" title="طباعة">🖨️</button>
                <button onclick="deleteTeacherAbsence('${a._id}')" class="text-red-600 hover:bg-red-100 p-1 rounded" title="حذف">🗑️</button>
            </td>
        </tr>`).join('');
}

async function deleteTeacherAbsence(id) {
    if(!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
    const res = await apiCall(`/api/supervisor/teacher-absence/${id}`, 'DELETE');
    if(res) { showAlert('تم الحذف بنجاح'); loadTeacherAbsencesTable(); }
}

function printTeacherTicket(id) {
    const row = document.getElementById(`row-${id}`);
    const name = row.cells[0].innerText; 
    const date = row.cells[1].innerText; 
    const duration = row.cells[2].innerText; 
    const reason = row.cells[3].innerText;
    
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html dir="rtl">
        <head>
            <title>إشعار بغياب أستاذ</title>
            <style>body{font-family:Cairo; padding:20px;}</style>
        </head>
        <body>
            ${getOfficialHeaderHTML('وصل إشعار بغياب أستاذ(ة)')}
            
            <div style="text-align: right; margin-top: 40px; font-size: 16px; line-height: 2.5;">
                <p><strong>الأستاذ(ة):</strong> <span style="font-size: 18px; border-bottom: 1px dotted #000;">${name}</span></p>
                <p><strong>تاريخ الغياب:</strong> ${date}</p>
                <p><strong>مدة الغياب:</strong> ${duration}</p>
                <p><strong>المبرر / نوع الرخصة:</strong> ${reason}</p>
            </div>
            
            <div style="margin-top: 80px; display: flex; justify-content: space-between; padding: 0 50px;">
                <p style="font-weight: bold;">توقيع المعني بالأمر</p>
                <p style="font-weight: bold;">توقيع الإدارة التربوية</p>
            </div>
            
            <script>
                // انتظار تحميل الصفحة ثم الطباعة
                setTimeout(() => { window.print(); window.close(); }, 500);
            <\/script>
        </body>
        </html>
    `);
}

// ================= الغيابات اليومية وتبريرها =================
function renderDailyTable() {
    const search = document.getElementById('dailySearch').value.toLowerCase();
    const studentMap = {};
    
    allRecords.forEach(rec => {
        rec.absentStudents.forEach(s => {
            if (s.status === 'resolved') return; 
            if (!studentMap[s.massarCode]) { studentMap[s.massarCode] = { name: s.name, className: rec.className, sessions: [] }; }
            studentMap[s.massarCode].sessions.push({ recordId: rec._id, date: rec.date, time: rec.session, subject: rec.subject, justified: s.justified, note: s.justificationNote });
        });
    });
    
    currentDailyStudents = studentMap; 
    let students = Object.keys(studentMap).map(code => ({ code, ...studentMap[code] }));
    if (search) students = students.filter(s => s.name.toLowerCase().includes(search));

    document.getElementById('dailyCount').innerText = students.length;
    const selectAllBtn = document.getElementById('selectAllTickets');
    if(selectAllBtn) selectAllBtn.checked = false;

    document.getElementById('dailyBody').innerHTML = students.map(s => `
        <tr class="border-b hover:bg-indigo-50/50">
            <td class="p-4 text-center"><input type="checkbox" class="ticket-checkbox w-5 h-5 accent-indigo-600 cursor-pointer" value="${s.code}" data-name="${s.name}" data-class="${s.className}"></td>
            <td class="p-4 font-bold">${s.name}<br><span class="text-xs text-indigo-500">${s.className}</span></td>
            <td class="p-4 text-center"><span class="px-3 py-1 rounded-full text-xs font-bold ${s.sessions.length >= 3 ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}">${s.sessions.length} حصص</span></td>
            <td class="p-4 text-center"><button onclick="showModal('${s.code}')" class="text-indigo-600 font-bold bg-indigo-50 px-4 py-2 rounded shadow-sm border">🔍 التفاصيل</button></td>
            <td class="p-4 text-center"><button onclick="issueTicket('${s.code}', '${s.name}', '${s.className}')" class="bg-gray-800 text-white px-4 py-2 rounded text-xs font-bold shadow-sm">إصدار رخصة 🖨️</button></td>
        </tr>`).join('');
}
// دالة تحديد/إلغاء تحديد الكل
function toggleAllTickets(source) {
    document.querySelectorAll('.ticket-checkbox').forEach(cb => cb.checked = source.checked);
}

function toggleModal() { document.getElementById('detailsModal').classList.toggle('hidden'); }
function showModal(code) { 
    const student = currentDailyStudents[code]; if(!student) return; 
    document.getElementById('modalTitle').innerText = `غيابات التلميذ: ${student.name}`; 
    document.getElementById('modalRows').innerHTML = student.sessions.map(sess => `
        <tr class="border-b">
            <td class="p-3 font-bold">${sess.date}</td><td class="p-3"><span class="text-xs block text-gray-500">${sess.time}</span>${sess.subject}</td>
            <td class="p-3 text-center">${sess.justified ? `<span class="text-green-600 bg-green-50 px-2 rounded">مبرر ✔️</span>` : `<span class="text-red-600 bg-red-50 px-2 rounded">غير مبرر ❌</span>`}</td>
            <td class="p-3 text-center">${!sess.justified ? `<button onclick="justifyAbsence('${sess.recordId}', '${code}')" class="bg-green-500 text-white px-3 py-1 rounded text-xs font-bold">تبرير</button>` : `-`}</td>
        </tr>`).join(''); 
    toggleModal(); 
}
async function justifyAbsence(recordId, massarCode) {
    const reason = prompt("أدخل سبب التبرير:");
    if (!reason) return;
    const res = await apiCall('/api/supervisor/justify', 'POST', { recordId, massarCode, reason });
    if (res) { showAlert('تم التبرير'); toggleModal(); reloadAttendanceData(); }
}
function generateCompactTicketHTML(ticketId, name, cls) {
    return `
        <div class="compact-ticket">
            ${getOfficialHeaderHTML('ورقة السماح بالدخول', true)}
            <div style="font-size: 11px; line-height: 2; margin-top: 10px; font-family: 'Cairo', sans-serif; font-weight: bold;">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px dotted #ccc;"><span>المرجع:</span> <strong style="font-family: monospace; font-size: 13px;">${ticketId}</strong></div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px dotted #ccc;"><span>الاسم:</span> <strong style="font-size: 12px;">${name}</strong></div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px dotted #ccc;"><span>القسم:</span> <strong>${cls}</strong></div>
                <div style="display: flex; justify-content: space-between;"><span>التاريخ:</span> <strong style="font-size: 10px;">${new Date().toLocaleString('ar-MA')}</strong></div>
            </div>
            <div style="position: absolute; bottom: 5mm; left: 5mm; text-align: left; font-size: 10px; font-weight: bold;">توقيع الحراسة العامة</div>
        </div>
    `;
}

// طباعة رخصة لتلميذ واحد
async function issueTicket(code, name, cls) { 
    const res = await apiCall('/api/supervisor/issue-ticket', 'POST', { massarCode: code, studentName: name, className: cls }); 
    if (res && res.ticketId) { 
        document.getElementById('printArea').innerHTML = generateCompactTicketHTML(res.ticketId, name, cls); 
        document.body.classList.add('print-mode-ticket'); window.print(); document.body.classList.remove('print-mode-ticket'); 
        document.getElementById('printArea').innerHTML = ""; // تنظيف
        showAlert(`تم الإصدار لـ ${name}`, 'success'); reloadAttendanceData(); 
    } 
}

async function printSelectedTickets() {
    const checkboxes = document.querySelectorAll('.ticket-checkbox:checked');
    if (checkboxes.length === 0) return showAlert('المرجو تحديد تلميذ واحد على الأقل', 'error');

    showAlert(`جاري تجهيز ${checkboxes.length} رخص دخول...`, 'success');
    let combinedHtml = '';

    for (let cb of checkboxes) {
        const code = cb.value;
        const name = cb.getAttribute('data-name');
        const cls = cb.getAttribute('data-class');
        const res = await apiCall('/api/supervisor/issue-ticket', 'POST', { massarCode: code, studentName: name, className: cls });
        if (res && res.ticketId) combinedHtml += generateCompactTicketHTML(res.ticketId, name, cls);
    }

    if (combinedHtml !== '') {
        document.getElementById('printArea').innerHTML = combinedHtml;
        document.body.classList.add('print-mode-ticket'); window.print(); document.body.classList.remove('print-mode-ticket'); 
        document.getElementById('printArea').innerHTML = ''; // تنظيف
        showAlert(`تمت طباعة الرخص بنجاح!`, 'success');
        reloadAttendanceData();
    }
}


function updateDateTime() {
    const now = new Date();
    
    // إعدادات التنسيق باللغة العربية
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: true 
    };
    
    const formattedDate = now.toLocaleDateString('ar-MA', options);
    document.getElementById('dateTime').textContent = formattedDate;
}

// تحديث الوقت فوراً عند التحميل
updateDateTime();

// تحديث الوقت كل ثانية واحدة
setInterval(updateDateTime, 1000);
// --- الغياب والتقارير الأسبوعية (تبقى كما هي من التحديث السابق) ---
async function printWeeklyReport() {
    const className = document.getElementById('weeklyClassSelect').value;
    const selectedDateStr = document.getElementById('weeklyDateSelect').value;
    if (!className || !selectedDateStr) return showAlert('المرجو اختيار القسم والتاريخ', 'error');

    const selectedDate = new Date(selectedDateStr);
    const dayOfWeek = selectedDate.getDay(); 
    const diffToMonday = selectedDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    const monday = new Date(selectedDate.setDate(diffToMonday));
    const weekDays = [];
    for (let i = 0; i < 6; i++) {
        const d = new Date(monday); d.setDate(monday.getDate() + i);
        weekDays.push({ name: ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][i], dateStr: d.toISOString().split('T')[0], formatted: d.toLocaleDateString('ar-MA', { day: '2-digit', month: '2-digit' }) });
    }
    const weekDatesStr = weekDays.map(d => d.dateStr);
    const records = allRecords.filter(r => r.className === className && weekDatesStr.includes(r.date));
    
    let students = [];
    try {
        const res = await apiCall(`/api/supervisor/students?className=${encodeURIComponent(className)}`);
        if (res && res.length > 0) students = res.map(s => ({ code: s.massarCode, name: s.name || s.fullName })).sort((a,b) => a.name.localeCompare(b.name, 'ar'));
    } catch (e) {}

    if (students.length === 0) {
        let studentsObj = {};
        allRecords.filter(r => r.className === className).forEach(r => r.absentStudents.forEach(s => { if(!studentsObj[s.massarCode]) studentsObj[s.massarCode] = s.name; }));
        students = Object.keys(studentsObj).map(code => ({ code, name: studentsObj[code] })).sort((a,b) => a.name.localeCompare(b.name, 'ar'));
    }
    if(students.length === 0) return showAlert('لا يوجد تلاميذ مسجلين لهذا القسم', 'error');

    let grid = {}; let teachers = {}; 
    students.forEach(s => { grid[s.code] = {}; weekDatesStr.forEach(d => grid[s.code][d] = {}); });
    weekDatesStr.forEach(d => teachers[d] = {});

    const getHourSlots = (session) => {
        let slots = []; const str = session.replace(/\s/g, ''); 
        if(str.includes('8') || str.includes('08')) { slots.push(1); if(str.includes('10')) slots.push(2); } else if(str.includes('9') || str.includes('09')) slots.push(2);
        if(str.includes('10') && !str.includes('08')) { slots.push(3); if(str.includes('12')) slots.push(4); } else if(str.includes('11')) slots.push(4);
        if(str.includes('14') || str.includes('2:')) { slots.push(5); if(str.includes('16') || str.includes('4:')) slots.push(6); } else if(str.includes('15') || str.includes('3:')) slots.push(6);
        if((str.includes('16') || str.includes('4:')) && !str.includes('14')) { slots.push(7); if(str.includes('18') || str.includes('6:')) slots.push(8); } else if(str.includes('17') || str.includes('5:')) slots.push(8);
        if(slots.length === 0) slots.push(1); return slots;
    };

    records.forEach(rec => {
        const slots = getHourSlots(rec.session);
        slots.forEach(slot => {
            teachers[rec.date][slot] = `<span style="font-weight:900;">${rec.teacherName.split(' ')[0]}</span><br><span style="color:#555;">${rec.subject.length > 15 ? rec.subject.substring(0, 15) + '..' : rec.subject}</span>`;
            rec.absentStudents.forEach(s => { if(grid[s.massarCode] && grid[s.massarCode][rec.date]) grid[s.massarCode][rec.date][slot] = s.justified ? 'O' : 'X'; });
        });
    });

    let html = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column;" dir="rtl">
        ${getOfficialHeaderHTML('التقرير الأسبوعي للغياب')}
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:11px; font-weight:bold;">
            <div>القسم: <span style="font-size:13px; font-weight:900;">${className}</span></div><div>الأسبوع: من ${weekDays[0].formatted} إلى ${weekDays[5].formatted}</div>
        </div>
        <table class="weekly-table" style="flex-grow:1;">
            <thead>
                <tr><th rowspan="2" style="width:15%;">الاسم الكامل</th>${weekDays.map(d => `<th colspan="8" class="day-separator">${d.name} <span style="font-size:7px; font-weight:normal;">(${d.formatted})</span></th>`).join('')}</tr>
                <tr>${weekDays.map(d => [1,2,3,4,5,6,7,8].map((h, i) => `<th class="${i===0 ? 'day-separator' : ''}" style="width:1.4%; font-size:8px;">${h}</th>`).join('')).join('')}</tr>
            </thead>
            <tbody>
                ${students.map((s, index) => `<tr><td class="student-name-td">${index + 1}. ${s.name}</td>${weekDays.map(d => [1,2,3,4,5,6,7,8].map((h, i) => { const val = grid[s.code][d.dateStr][h]; const color = val === 'O' ? 'green' : (val === 'X' ? 'red' : 'transparent'); return `<td class="${i===0 ? 'day-separator' : ''}" style="color:${color};">${val || ''}</td>`; }).join('')).join('')}</tr>`).join('')}
            </tbody>
            <tfoot>
                <tr><td style="font-weight:bold; font-size:9px; background:#f9fafb;">توقيعات الأساتذة والمادة</td>${weekDays.map(d => [1,2,3,4,5,6,7,8].map((h, i) => `<td class="${i===0 ? 'day-separator' : ''}"><div class="vertical-text">${teachers[d.dateStr][h] || ''}</div></td>`).join('')).join('')}</tr>
            </tfoot>
        </table>
        <div style="display:flex; justify-content:space-between; align-items:flex-end; font-size:10px; font-weight:bold; margin-top:2px;">
            <div>مفتاح: (<span style="color:red; font-size:12px;">X</span>) غياب غير مبرر | (<span style="color:green; font-size:12px;">O</span>) غياب مبرر</div><div>توقيع وختم الحراسة العامة</div>
        </div>
    </div>`;
    document.getElementById('printWeeklyReport').innerHTML = html; document.body.classList.add('print-mode-weekly'); window.print(); document.body.classList.remove('print-mode-weekly');
}
// ================= الإحصائيات =================
function renderStatsSection() {
    if (!allRecords || allRecords.length === 0) {
        // تفريغ الحاويات في حال لا توجد بيانات
        const containers = ['statsTeachers', 'statsDates', 'statsGender', 'alertsContainer'];
        containers.forEach(id => {
            const el = document.getElementById(id);
            if(el) el.innerHTML = '<p class="text-gray-400 text-center p-4">لا توجد بيانات كافية</p>';
        });
        return;
    }

    let totalHours = 0, justHours = 0, unjustHours = 0;
    let maleAbsences = 0, femaleAbsences = 0; // متغيرات النوع الجديدة
    let classCountMap = {}, teacherCountMap = {}, dateCountMap = {}, studentsAbsenceMap = {};
    let studentUnjustMap = {}; 

    // 1. معالجة البيانات من السجلات
    allRecords.forEach(rec => {
        teacherCountMap[rec.teacherName] = (teacherCountMap[rec.teacherName] || 0) + rec.absentStudents.length;
        dateCountMap[rec.date] = (dateCountMap[rec.date] || 0) + rec.absentStudents.length;
        
        rec.absentStudents.forEach(s => {
            let hoursValue = 1; // السجل يمثل ساعة واحدة (أو ساعتين حسب نظامك)
            totalHours += hoursValue; 
            classCountMap[rec.className] = (classCountMap[rec.className] || 0) + 1;
            
            // --- منطق توزيع النوع ---
            const sex = studentGenderMap[s.massarCode];
            if (sex === "ذكر") maleAbsences++;
            else if (sex === "أنثى") femaleAbsences++;

            if (!studentsAbsenceMap[s.massarCode]) {
                studentsAbsenceMap[s.massarCode] = { name: s.name, className: rec.className, dates: new Set() };
            }
            studentsAbsenceMap[s.massarCode].dates.add(rec.date);

            if(s.justified) {
                justHours += hoursValue;
            } else {
                unjustHours += hoursValue;
                studentUnjustMap[s.massarCode] = (studentUnjustMap[s.massarCode] || 0) + hoursValue;
            }
        });
    });

    // 2. تحديث أرقام البطاقات العلوية
    document.getElementById('statTotalHours').innerText = totalHours;
    document.getElementById('statJustified').innerText = justHours;
    document.getElementById('statUnjustified').innerText = unjustHours;
    
    let sortedClasses = Object.keys(classCountMap).sort((a,b) => classCountMap[b] - classCountMap[a]);
    document.getElementById('statWorstClass').innerText = sortedClasses[0] || '---';

    // 3. حساب مستويات الإنذار (10، 20، 30 ساعة)
    let count10 = 0, count20 = 0, count30 = 0;
    Object.values(studentUnjustMap).forEach(hours => {
        if (hours >= 30) count30++;
        else if (hours >= 20) count20++;
        else if (hours >= 10) count10++;
    });
    document.getElementById('min-stat-10').innerText = count10;
    document.getElementById('min-stat-20').innerText = count20;
    document.getElementById('min-stat-30').innerText = count30;

    // 4. رندر توزيع النوع (الذكر/الأنثى)
    const statsGenderEl = document.getElementById('statsGender');
    if (statsGenderEl) {
        const totalWithSex = maleAbsences + femaleAbsences || 1;
        const malePercent = Math.round((maleAbsences / totalWithSex) * 100);
        const femalePercent = Math.round((femaleAbsences / totalWithSex) * 100);

        statsGenderEl.innerHTML = `
            <div class="flex-1 w-full space-y-5">
                <div>
                    <div class="flex justify-between mb-1 font-bold text-sm">
                        <span class="text-blue-700">♂ ذكور (${maleAbsences} غياب)</span>
                        <span>${malePercent}%</span>
                    </div>
                    <div class="w-full bg-gray-100 rounded-full h-4 border shadow-inner">
                        <div class="bg-blue-500 h-4 rounded-full transition-all duration-1000 shadow-sm" style="width: ${malePercent}%"></div>
                    </div>
                </div>
                <div>
                    <div class="flex justify-between mb-1 font-bold text-sm">
                        <span class="text-pink-700">♀ إناث (${femaleAbsences} غياب)</span>
                        <span>${femalePercent}%</span>
                    </div>
                    <div class="w-full bg-gray-100 rounded-full h-4 border shadow-inner">
                        <div class="bg-pink-500 h-4 rounded-full transition-all duration-1000 shadow-sm" style="width: ${femalePercent}%"></div>
                    </div>
                </div>
            </div>
        `;
    }

    // 5. رادار خطر الانقطاع (Streak Radar)
    let redAlerts = [];
    const today = new Date();
    for (const code in studentsAbsenceMap) {
        const student = studentsAbsenceMap[code];
        const sortedDates = Array.from(student.dates).sort((a,b) => new Date(a) - new Date(b));
        if (sortedDates.length >= 3) {
            let maxStreak = 1, currentStreak = 1;
            for (let i = 1; i < sortedDates.length; i++) {
                const diffDays = Math.ceil(Math.abs(new Date(sortedDates[i]) - new Date(sortedDates[i-1])) / (1000 * 60 * 60 * 24));
                if (diffDays <= 3) currentStreak++; else currentStreak = 1;
                if (currentStreak > maxStreak) maxStreak = currentStreak;
            }
            const lastAbsenceDate = new Date(sortedDates[sortedDates.length - 1]);
            const daysSinceLast = Math.ceil(Math.abs(today - lastAbsenceDate) / (1000 * 60 * 60 * 24));
            
            if (maxStreak >= 3 && daysSinceLast <= 10) {
                redAlerts.push({ ...student, streak: maxStreak, lastDate: sortedDates[sortedDates.length - 1] });
            }
        }
    }
    const statAlertsElem = document.getElementById('statAlerts');
    if(statAlertsElem) statAlertsElem.innerText = redAlerts.length;

    document.getElementById('alertsContainer').innerHTML = redAlerts.length === 0 
        ? `<div class="p-4 text-center text-green-700 font-bold bg-green-50 rounded-lg">✅ لا توجد حالات انقطاع خطيرة</div>` 
        : redAlerts.map(a => `
            <div class="bg-white p-3 rounded-lg border-r-4 border-red-600 shadow-sm flex justify-between items-center mb-2">
                <div>
                    <p class="font-bold text-gray-800">${a.name}</p>
                    <p class="text-[10px] text-gray-500">${a.className} • آخر غياب: ${a.lastDate}</p>
                </div>
                <span class="bg-red-100 text-red-700 font-black px-2 py-1 rounded text-xs">${a.streak} أيام متواصلة</span>
            </div>
        `).join('');

    // 6. رسم الرسوم البيانية (الأعمدة) للأساتذة والتواريخ
    const drawBars = (dataMap, containerId, colorClass) => {
        const sortedArray = Object.keys(dataMap)
            .map(k => ({ label: k, count: dataMap[k] }))
            .sort((a,b) => b.count - a.count)
            .slice(0, 10);
        
        const maxVal = sortedArray[0] ? sortedArray[0].count : 1;
        const container = document.getElementById(containerId);
        if(!container) return;

        container.innerHTML = sortedArray.map(item => `
            <div class="mb-3">
                <div class="flex justify-between text-xs mb-1">
                    <span class="font-bold text-gray-700">${item.label}</span>
                    <span class="text-gray-500 font-bold">${item.count} حالة</span>
                </div>
                <div class="w-full bg-gray-100 rounded-full h-2">
                    <div class="${colorClass} h-2 rounded-full transition-all duration-700" 
                         style="width: ${Math.max((item.count / maxVal) * 100, 5)}%">
                    </div>
                </div>
            </div>
        `).join('');
    };

    drawBars(teacherCountMap, 'statsTeachers', 'bg-indigo-600'); 
    drawBars(dateCountMap, 'statsDates', 'bg-teal-600');
}

// ================= السجل السنوي وبيان المواظبة =================
function renderHistorySection() {
    const searchTerm = document.getElementById('historySearch') ? document.getElementById('historySearch').value.toLowerCase().trim() : '';
    const historyData = {};
    
    allRecords.forEach(rec => {
        if (!historyData[rec.className]) historyData[rec.className] = {};
        rec.absentStudents.forEach(s => {
            if (!historyData[rec.className][s.massarCode]) { historyData[rec.className][s.massarCode] = { name: s.name, total: 0, justified: 0, unjustified: 0 }; }
            historyData[rec.className][s.massarCode].total += 1; // باعتبار الحصة ساعتين
            if (s.justified) historyData[rec.className][s.massarCode].justified += 1;
            else historyData[rec.className][s.massarCode].unjustified += 1;
        });
    });

    const container = document.getElementById('historyContainer'); 
    container.innerHTML = ""; 

    Object.keys(historyData).sort().forEach(cls => {
        const allStudentsInClass = Object.keys(historyData[cls]).map(code => ({ code: code, ...historyData[cls][code] }));
        const filteredStudents = allStudentsInClass.filter(s => s.name.toLowerCase().includes(searchTerm) || s.code.toLowerCase().includes(searchTerm));
        if (filteredStudents.length === 0) return;

        container.innerHTML += `
            <div class="bg-white rounded-xl border shadow-sm overflow-hidden">
                <div class="bg-gray-100 p-4 border-b font-bold text-indigo-900 text-lg flex justify-between items-center">
                    <span>القسم: ${cls}</span>
                </div>
                <div class="overflow-x-auto">
                <table class="w-full text-right">
                    <tr class="text-gray-600 text-sm border-b bg-gray-50">
                        <th class="p-3">الاسم (مسار)</th>
                        <th class="p-3 text-center">إجمالي الغياب</th>
                        <th class="p-3 text-center text-red-500">غير مبرر</th>
                        <th class="p-3 text-center text-green-500">مبرر</th>
                        <th class="p-3 text-center w-48">استخراج</th>
                    </tr>
                    ${filteredStudents.map(s => `
                        <tr class="border-b hover:bg-gray-50 transition">
                            <td class="p-3 font-semibold text-gray-800">${s.name} <br><span class="text-xs text-gray-400 font-mono">${s.code}</span></td>
                            <td class="p-3 text-center font-bold text-lg">${s.total} س</td>
                            <td class="p-3 text-center font-bold text-red-600">${s.unjustified} س</td>
                            <td class="p-3 text-center font-bold text-green-600">${s.justified} س</td>
                            <td class="p-3 text-center space-y-2">
                                <button onclick="printSingleGrid('${s.code}', '${s.name}', '${cls}')" class="w-full bg-green-500 text-white text-xs px-2 py-1.5 rounded shadow hover:bg-green-600 transition">📅 شبكة سنوية</button>
                                <button onclick="printBulletin('${s.code}', '${s.name}', '${cls}', ${s.total}, ${s.justified}, ${s.unjustified})" class="w-full bg-blue-600 text-white text-xs px-2 py-1.5 rounded shadow hover:bg-blue-700 transition">📄 بيان مواظبة</button>
                            </td>
                        </tr>`).join('')}
                </table>
                </div>
            </div>`;
    });
    if (container.innerHTML === "" && searchTerm !== "") container.innerHTML = `<div class="text-center p-12 bg-white rounded-xl border text-gray-500"><p class="text-4xl mb-3">🚫</p><p class="font-bold">لا توجد نتائج</p></div>`;
}

// ================= Translation Data =================
const translations = {
    ar: {
        daily: "⚠️ غياب التلاميذ",
        teachers: "👨‍🏫 غياب الأساتذة",
        stats: "📊 الإحصائيات",
        history: "📚 السجل والمواظبة",
        searchStudent: "بحث عن تلميذ...",
        printSelected: "🖨️ طباعة رخص المحددين",
        studentName: "التلميذ / القسم",
        status: "الوضعية",
        details: "التفاصيل والتبرير",
        action: "الإجراء الفردي",
        logout: "خروج"
    },
    fr: {
        daily: "⚠️ Absence Éleves",
        teachers: "👨‍🏫 Absence Profs",
        stats: "📊 Statistiques",
        history: "📚 Archive & Assiduité",
        searchStudent: "Rechercher un élève...",
        printSelected: "🖨️ Imprimer les billets",
        studentName: "Élève / Classe",
        status: "Statut",
        details: "Détails & Justification",
        action: "Action Individuelle",
        logout: "Déconnexion"
    },
    en: {
        daily: "⚠️ Student Absence",
        teachers: "👨‍🏫 Teacher Absence",
        stats: "📊 Statistics",
        history: "📚 Records & Attendance",
        searchStudent: "Search student...",
        printSelected: "🖨️ Print Selected Tickets",
        studentName: "Student / Class",
        status: "Status",
        details: "Details & Justify",
        action: "Individual Action",
        logout: "Logout"
    }
};

let currentLang = localStorage.getItem('app_lang') || 'ar';

function changeLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('app_lang', lang);
    
    // Update Direction
    document.documentElement.dir = (lang === 'ar') ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;

    // Update Text Elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang][key]) {
            el.innerText = translations[lang][key];
        }
    });

    // Update Placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (translations[lang][key]) {
            el.placeholder = translations[lang][key];
        }
    });
}
function printBulletin(code, name, cls, total, just, unjust) {
    const studentAbsences = [];
    allRecords.forEach(rec => {
        const isAbsent = rec.absentStudents.find(s => s.massarCode === code);
        if (isAbsent) studentAbsences.push({ date: rec.date, time: rec.session, subject: rec.subject, just: isAbsent.justified, note: isAbsent.justificationNote });
    });

    const tableHtml = studentAbsences.map(a => `
        <tr>
            <td style="border: 1px solid #ddd; padding: 6px;">${a.date}</td>
            <td style="border: 1px solid #ddd; padding: 6px; font-family:monospace;">${a.time}</td>
            <td style="border: 1px solid #ddd; padding: 6px;">${a.subject}</td>
            <td style="border: 1px solid #ddd; padding: 6px; text-align:center; font-weight:bold; color: ${a.just ? 'green' : 'red'};">${a.just ? 'مبرر' : 'غير مبرر'}</td>
            <td style="border: 1px solid #ddd; padding: 6px; font-size:10px;">${a.note || '-'}</td>
        </tr>
    `).join('');

    const html = `
        <div class="print-break" dir="rtl">
            ${getOfficialHeaderHTML()}
            <h2 style="text-align:center; text-decoration:underline; margin: 20px 0; font-size:18px;">بيان المواظبة والغياب</h2>
            <div style="display:flex; justify-content:space-between; margin-bottom:20px; font-size:14px;">
                <div><p><strong>التلميذ(ة):</strong> ${name}</p><p><strong>رقم مسار:</strong> ${code}</p><p><strong>القسم:</strong> ${cls}</p></div>
                <div style="background:#f9f9f9; padding:10px; border:1px solid #000; text-align:center;">
                    <p>إجمالي الغياب: <strong>${total} ساعة</strong></p>
                    <p>غياب غير مبرر: <strong style="color:red;">${unjust} ساعة</strong></p>
                    <p>غياب مبرر: <strong style="color:green;">${just} ساعة</strong></p>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; text-align:right; font-size:12px; margin-bottom:30px;">
                <thead style="background:#eee;"><tr><th style="border:1px solid #ddd; padding:6px;">التاريخ</th><th style="border:1px solid #ddd; padding:6px;">الحصة</th><th style="border:1px solid #ddd; padding:6px;">المادة</th><th style="border:1px solid #ddd; padding:6px;">الوضعية</th><th style="border:1px solid #ddd; padding:6px;">المبرر</th></tr></thead>
                <tbody>${tableHtml}</tbody>
            </table>
            <div style="text-align:left; padding-left:50px;">
                <p>حرر بـ ........................ في: ${new Date().toLocaleDateString('ar-MA')}</p><br>
                <p><strong>توقيع وختم الحراسة العامة</strong></p>
            </div>
        </div>
    `;
    document.getElementById('printBulletinArea').innerHTML = html;
    document.body.classList.add('print-mode-bulletin');
    window.print();
    document.body.classList.remove('print-mode-bulletin');
}

function buildAbsenceMap(massarCode) {
    let map = {}; monthsData.forEach(m => { map[m.num] = { AM: {}, PM: {} }; });
    allRecords.forEach(rec => {
        if (rec.absentStudents.find(s => s.massarCode === massarCode) && rec.date) {
            const parts = rec.date.split('-'); 
            if (parts.length === 3) {
                const month = parts[1], day = parseInt(parts[2]), hour = parseInt(rec.session.split(':')[0]);
                if (map[month]) map[month][hour < 13 ? 'AM' : 'PM'][day] = (map[month][hour < 13 ? 'AM' : 'PM'][day] || 0) + 1; 
            }
        }
    });
    return map;
}

function generateGridHTML(studentName, massarCode, className) {
    const map = buildAbsenceMap(massarCode);
    let tableHtml = `<table class="grid-table" dir="rtl"><tr><th colspan="2">الشهر / اليوم</th>`;
    for(let i=1; i<=31; i++) tableHtml += `<th>${i}</th>`; tableHtml += `</tr>`;
    monthsData.forEach(month => {
        tableHtml += `<tr><td rowspan="2" class="month-col"><div class="month-cell">${month.name}</div></td><td class="ampm-col">ص</td>`;
        for(let i=1; i<=31; i++) { const val = map[month.num]['AM'][i]; tableHtml += `<td class="font-bold text-indigo-900">${val ? val : ''}</td>`; }
        tableHtml += `</tr><tr><td class="ampm-col">م</td>`;
        for(let i=1; i<=31; i++) { const val = map[month.num]['PM'][i]; tableHtml += `<td>${val ? val : ''}</td>`; } tableHtml += `</tr>`;
    }); tableHtml += `</table>`;

    return `<div class="print-break" dir="rtl">
        ${getOfficialHeaderHTML()}
        <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size:12px;">
            <div style="text-align: right;"><p><strong>التلميذ(ة):</strong> ${studentName}</p><p><strong>مسار:</strong> ${massarCode}</p><p><strong>القسم:</strong> ${className}</p></div>
            <div style="text-align: left;"><p><strong>الموسم الدراسي:</strong> ${schoolYear}</p><p><strong>شبكة الغياب السنوية</strong></p></div>
        </div>
        ${tableHtml}
        <div style="margin-top: 10px; font-size: 10px; text-align: center;"><p>ملاحظة: (ص) تعني الفترة الصباحية | (م) تعني الفترة المسائية</p></div>
    </div>`;
}

function printSingleGrid(massarCode, studentName, className) { document.getElementById('printAbsenceGrid').innerHTML = generateGridHTML(studentName, massarCode, className); document.body.classList.add('print-mode-grid'); window.print(); document.body.classList.remove('print-mode-grid'); }
function printAllGrids() {
    const container = document.getElementById('printAbsenceGrid'); container.innerHTML = "";
    const uniqueStudents = {}; allRecords.forEach(rec => { rec.absentStudents.forEach(s => { if(!uniqueStudents[s.massarCode]) uniqueStudents[s.massarCode] = { name: s.name, className: rec.className }; }); });
    const codes = Object.keys(uniqueStudents); if(codes.length === 0) return showAlert("لا يوجد سجل غياب", "warning");
    codes.forEach(code => { container.innerHTML += generateGridHTML(uniqueStudents[code].name, code, uniqueStudents[code].className); });
    document.body.classList.add('print-mode-grid'); window.print(); document.body.classList.remove('print-mode-grid');
}

// ================= التقرير الأسبوعي التقاطعي (الميزة الجديدة) =================
function updateWeeklyClassDropdown() {
    const classSelect = document.getElementById('weeklyClassSelect');
    const classes = [...new Set(allRecords.map(r => r.className))].sort();
    classSelect.innerHTML = '<option value="">-- اختر القسم --</option>' + 
        classes.map(c => `<option value="${c}">${c}</option>`).join('');
}
function printTeacherAbsenceLog() {
    const absences = document.getElementById('teacherAbsenceBody').innerHTML;
    // التحقق من وجود بيانات
    if (absences.includes('لم يتم تسجيل أي غياب')) {
        return showAlert('لا توجد بيانات للطباعة', 'error');
    }

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html dir="rtl">
        <head>
            <title>سجل غياب الأساتذة</title>
            <style>
                body { font-family: 'Cairo', sans-serif; padding: 20px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 12px; text-align: right; }
                th { background-color: #f3f4f6; font-weight: bold; }
                .header { margin-bottom: 30px; }
            </style>
        </head>
        <body>
            ${getOfficialHeaderHTML('سجل غياب الأساتذة اليومي والسنوي')}
            <table>
                <thead>
                    <tr>
                        <th>الأستاذ(ة)</th>
                        <th>التاريخ</th>
                        <th>المدة</th>
                        <th>المبرر / السبب</th>
                    </tr>
                </thead>
                <tbody>
                    ${absences.replace(/<button.*?<\/button>/g, '')} 
                </tbody>
            </table>
            <div style="margin-top: 50px; text-align: left; padding-left: 50px;">
                <p>توقيع الإدارة التربوية</p>
            </div>
            <script>
                setTimeout(() => { window.print(); window.close(); }, 500);
            <\/script>
        </body>
        </html>
    `);
    printWindow.document.close();
}
async function printWeeklyReport() {
    const className = document.getElementById('weeklyClassSelect').value;
    const selectedDateStr = document.getElementById('weeklyDateSelect').value;

    if (!className || !selectedDateStr) {
        return showAlert('المرجو اختيار القسم وتاريخ من الأسبوع المراد طباعته', 'error');
    }

    // 1. حساب أيام الأسبوع (من الاثنين إلى السبت)
    const selectedDate = new Date(selectedDateStr);
    const dayOfWeek = selectedDate.getDay(); 
    const diffToMonday = selectedDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    const monday = new Date(selectedDate.setDate(diffToMonday));

    const weekDays = [];
    const dayNames = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    for (let i = 0; i < 6; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        weekDays.push({
            name: dayNames[i],
            dateStr: d.toISOString().split('T')[0],
            formatted: d.toLocaleDateString('ar-MA', { day: '2-digit', month: '2-digit' })
        });
    }

    const weekDatesStr = weekDays.map(d => d.dateStr);

    // 2. فلترة السجلات (الغيابات) للقسم والأسبوع المحدد فقط
    const records = allRecords.filter(r => r.className === className && weekDatesStr.includes(r.date));
    
    // =========================================================
    // 3. (الجديد) جلب اللائحة الكاملة لجميع تلاميذ القسم من السيرفر
    // =========================================================
    let students = [];
    try {
        // نفترض أن لديك رابط API يجلب تلاميذ القسم (عدله حسب نظامك إذا لزم الأمر)
        const res = await apiCall(`/api/supervisor/students?className=${encodeURIComponent(className)}`);
        if (res && res.length > 0) {
            // ترتيب التلاميذ أبجدياً
            students = res.map(s => ({ code: s.massarCode, name: s.name || s.fullName })).sort((a,b) => a.name.localeCompare(b.name, 'ar'));
        }
    } catch (e) {
        console.error("تعذر جلب اللائحة الكاملة للتلاميذ", e);
    }

    // (خطة بديلة - Fallback): إذا لم يعمل الـ API، سنستخرج الأسماء من الأرشيف كالسابق
    if (students.length === 0) {
        let studentsObj = {};
        allRecords.filter(r => r.className === className).forEach(r => {
            r.absentStudents.forEach(s => { if(!studentsObj[s.massarCode]) studentsObj[s.massarCode] = s.name; });
        });
        students = Object.keys(studentsObj).map(code => ({ code, name: studentsObj[code] })).sort((a,b) => a.name.localeCompare(b.name, 'ar'));
    }

    if(students.length === 0) return showAlert('لا يوجد تلاميذ مسجلين لهذا القسم', 'error');

    // 4. بناء مصفوفات الشبكة
    let grid = {}; 
    let teachers = {}; 
    
    // تهيئة الشبكة لجميع التلاميذ (الغائبين والحاضرين)
    students.forEach(s => { 
        grid[s.code] = {}; 
        weekDatesStr.forEach(d => grid[s.code][d] = {}); 
    });
    weekDatesStr.forEach(d => teachers[d] = {});

    // خوارزمية تحديد الحصص
    const getHourSlots = (session) => {
        let slots = [];
        const str = session.replace(/\s/g, ''); 
        if(str.includes('8') || str.includes('08')) { slots.push(1); if(str.includes('10')) slots.push(2); }
        else if(str.includes('9') || str.includes('09')) slots.push(2);
        if(str.includes('10') && !str.includes('08')) { slots.push(3); if(str.includes('12')) slots.push(4); }
        else if(str.includes('11')) slots.push(4);
        
        if(str.includes('14') || str.includes('2:')) { slots.push(5); if(str.includes('16') || str.includes('4:')) slots.push(6); }
        else if(str.includes('15') || str.includes('3:')) slots.push(6);
        if((str.includes('16') || str.includes('4:')) && !str.includes('14')) { slots.push(7); if(str.includes('18') || str.includes('6:')) slots.push(8); }
        else if(str.includes('17') || str.includes('5:')) slots.push(8);
        
        if(slots.length === 0) slots.push(1);
        return slots;
    };

    // وضع علامات الغياب فقط للتلاميذ الغائبين (X أو O)، الباقي سيبقى فارغاً تلقائياً
    records.forEach(rec => {
        const slots = getHourSlots(rec.session);
        slots.forEach(slot => {
            let teacherStr = rec.teacherName.split(' ')[0]; 
            let subjectStr = rec.subject.length > 15 ? rec.subject.substring(0, 15) + '..' : rec.subject;
            
            teachers[rec.date][slot] = `<span style="font-weight:900;">${teacherStr}</span><br><span style="color:#555;">${subjectStr}</span>`;
            
            rec.absentStudents.forEach(s => {
                // التأكد من أن التلميذ موجود في اللائحة الكاملة أولاً
                if(grid[s.massarCode] && grid[s.massarCode][rec.date]) {
                    grid[s.massarCode][rec.date][slot] = s.justified ? 'O' : 'X';
                }
            });
        });
    });

    // 5. توليد HTML
    let html = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column;" dir="rtl">
        ${getOfficialHeaderHTML('التقرير الأسبوعي للغياب')}
        
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:11px; font-weight:bold;">
            <div>القسم: <span style="font-size:13px; font-weight:900;">${className}</span></div>
            <div>الأسبوع: من ${weekDays[0].formatted} إلى ${weekDays[5].formatted}</div>
        </div>
        
        <table class="weekly-table" style="flex-grow:1;">
            <thead>
                <tr>
                    <th rowspan="2" style="width:15%;">الاسم الكامل</th>
                    ${weekDays.map(d => `<th colspan="8" class="day-separator">${d.name} <span style="font-size:7px; font-weight:normal;">(${d.formatted})</span></th>`).join('')}
                </tr>
                <tr>
                    ${weekDays.map(d => [1,2,3,4,5,6,7,8].map((h, i) => `<th class="${i===0 ? 'day-separator' : ''}" style="width:1.4%; font-size:8px;">${h}</th>`).join('')).join('')}
                </tr>
            </thead>
            <tbody>
                ${students.map((s, index) => `
                    <tr>
                        <td class="student-name-td">${index + 1}. ${s.name}</td>
                        ${weekDays.map(d => [1,2,3,4,5,6,7,8].map((h, i) => {
                            const val = grid[s.code][d.dateStr][h];
                            const color = val === 'O' ? 'green' : (val === 'X' ? 'red' : 'transparent');
                            return `<td class="${i===0 ? 'day-separator' : ''}" style="color:${color};">${val || ''}</td>`;
                        }).join('')).join('')}
                    </tr>
                `).join('')}
            </tbody>
            <tfoot>
                <tr>
                    <td style="font-weight:bold; font-size:9px; background:#f9fafb;">توقيعات الأساتذة والمادة</td>
                    ${weekDays.map(d => [1,2,3,4,5,6,7,8].map((h, i) => {
                        const tInfo = teachers[d.dateStr][h] || '';
                        return `<td class="${i===0 ? 'day-separator' : ''}"><div class="vertical-text">${tInfo}</div></td>`;
                    }).join('')).join('')}
                </tr>
            </tfoot>
        </table>
        
        <div style="display:flex; justify-content:space-between; align-items:flex-end; font-size:10px; font-weight:bold; margin-top:2px;">
            <div>مفتاح: (<span style="color:red; font-size:12px;">X</span>) غياب غير مبرر | (<span style="color:green; font-size:12px;">O</span>) غياب مبرر</div>
            <div>توقيع وختم الحراسة العامة</div>
        </div>
    </div>`;

    document.getElementById('printWeeklyReport').innerHTML = html;
    document.body.classList.add('print-mode-weekly');
    window.print();
    document.body.classList.remove('print-mode-weekly');
}
// بدء التشغيل
init();