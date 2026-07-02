const token = localStorage.getItem('mbridge_token');
let activeStudent = null;
let loadedHistory = []; // هذا المتغير ضروري جداً لعملية الطباعة
let schoolInfo = {}; 

// دالة مساعدة لجلب الترويسة (منقولة من ملف script.js لضمان التكامل)
function getOfficialHeaderHTML(documentTitle = "") {
    // جلب البيانات من localStorage كنسخة احتياطية
    const localInfo = JSON.parse(localStorage.getItem('school_info') || '{}');
    
    // دمج البيانات (الأولوية لـ schoolInfo المحملة من السيرفر، ثم localInfo)
    const info = (schoolInfo && Object.keys(schoolInfo).length) ? schoolInfo : localInfo;

    const schoolYear = new Date().getMonth() > 6 
        ? `${new Date().getFullYear()} / ${new Date().getFullYear() + 1}` 
        : `${new Date().getFullYear() - 1} / ${new Date().getFullYear()}`;

    return `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 15px; border-bottom: 2px solid black; padding-bottom: 10px; direction: rtl; font-family: 'Cairo', sans-serif;">
            <div style="text-align: right; font-size: 11px; line-height: 1.6; font-weight: bold;">
                <p style="margin: 0;">المملكة المغربية</p>
                <p style="margin: 0;">${info.ministry || '................'}</p>
                <p style="margin: 0;">الأكاديمية الجهوية: ${info.academy || '................'}</p>
                <p style="margin: 0;">المديرية الاقليمية: ${info.direction || '................'}</p>
                <p style="margin: 0;">المؤسسة: ${info.name || '................'}</p> 
            </div>
            <div style="text-align: center; flex-grow: 1;">
                <h2 style="margin: 0; font-size: 18px; font-weight: 900; text-decoration: underline;">${documentTitle}</h2>
            </div>
            <div style="text-align: left; font-size: 11px; line-height: 1.6; font-weight: bold;">
                <p style="margin: 0;">الموسم الدراسي: ${schoolYear}</p>
                <p style="margin: 0;">التاريخ: ${new Date().toLocaleDateString('ar-MA')}</p>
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
    } catch(e) { return null; }
}

async function init() {
    if(!token) return location.href = 'login.html';
    await loadSchoolHeader();
    const user = await apiCall('/api/specialist/me');
    if (user) document.getElementById('userName').innerText = `المختص: ${user.username}`;
    
    loadDashboardCases(); // تحميل الحالات التلقائية عند الدخول
    
}


async function loadSchoolHeader() {
    const info = await apiCall('/api/admin/settings/school');
    if (info) {
        schoolInfo = info;
        // حفظها في localStorage لكي تستخدمها دالة getOfficialHeaderHTML
        localStorage.setItem('school_info', JSON.stringify(info));
    }
}


async function loadDashboardCases() {
    const data = await apiCall('/api/specialist/dashboard-cases');
    if (!data) return;

    document.getElementById('absCount').innerText = data.criticalAbsences.length;
    document.getElementById('criticalAbsencesList').innerHTML = data.criticalAbsences.map(s => `
        <div onclick="openStudentProfile('${s.massarCode}')" class="flex justify-between items-center p-3 bg-white border rounded-xl hover:bg-red-50 cursor-pointer transition border-r-4 border-r-red-500 shadow-sm">
            <div>
                <p class="font-black text-slate-800">${s.name}</p>
                <p class="text-xs text-gray-500">${s.className} • ${s.massarCode}</p>
            </div>
            <div class="bg-red-100 text-red-700 px-3 py-1 rounded-lg font-black text-sm">${s.hours} ساعة</div>
        </div>
    `).join('') || '<p class="text-gray-400 p-4 text-center">لا توجد حالات غياب مفرط ✅</p>';

    document.getElementById('behCount').innerText = data.behaviorReports.length;
    document.getElementById('newBehaviorReportsList').innerHTML = data.behaviorReports.map(r => `
        <div onclick="openStudentProfile('${r.massarCode}')" class="p-3 bg-white border rounded-xl hover:bg-amber-50 cursor-pointer transition border-r-4 border-r-amber-500 shadow-sm">
            <div class="flex justify-between mb-1">
                <p class="font-black text-slate-800 text-sm">${r.studentName}</p>
                <span class="text-[10px] text-gray-400 font-bold">${r.date}</span>
            </div>
            <p class="text-xs text-amber-700 font-bold mb-1">${r.teacherName} (${r.className})</p>
            <p class="text-[11px] text-slate-600 line-clamp-2 italic">${r.behavior}</p>
        </div>
    `).join('') || '<p class="text-gray-400 p-4 text-center">لا توجد تقارير سلوك حديثة ✅</p>';
}

async function openStudentProfile(code) {
    const data = await apiCall(`/api/specialist/student-profile/${code}`);
    if (data && data.student) {
        activeStudent = data.student;
        document.getElementById('profileSection').classList.remove('hidden');
        document.getElementById('profileSection').scrollIntoView({ behavior: 'smooth' });
        renderProfile(data);
    }
}

function searchProfile() {
    const code = document.getElementById('studentSearch').value.trim();
    if (code) openStudentProfile(code);
}

function renderProfile(data) {
    const { student, attendance, behaviorReports, specialistHistory } = data;
    loadedHistory = specialistHistory; 

    // 1. تحديث الهوية (الكود الذي أرفقته)
    document.getElementById('viewName').innerText = student.name;
    document.getElementById('viewClass').innerText = student.className;
    document.getElementById('viewCode').innerText = student.massarCode;
    document.getElementById('avatarLetter').innerText = student.name[0];
    
    // 2. حساب ساعات الغياب
    let totalHours = 0;
    attendance.forEach(rec => {
        totalHours += rec.absentStudents.filter(s => s.massarCode === student.massarCode).length;
    });
    document.getElementById('viewAbsenceHours').innerText = totalHours;

    // 3. عرض تقارير الأساتذة (المطلوب الجديد)
    const behaviorContainer = document.getElementById('teacherReportsDetailList');
    document.getElementById('behaviorTotalBadge').innerText = `${behaviorReports.length} تقرير`;

    if (behaviorReports.length === 0) {
        behaviorContainer.innerHTML = `
            <div class="p-10 text-center text-green-600 bg-green-50/30">
                <p class="font-bold">✅ لا توجد تقارير سلوك مسجلة لهذا التلميذ من طرف الأساتذة.</p>
            </div>`;
    } else {
        behaviorContainer.innerHTML = behaviorReports.map(r => `
            <div class="p-5 hover:bg-slate-50 transition">
                <div class="flex flex-col md:flex-row justify-between items-start gap-4 mb-3">
                    <div class="flex items-center gap-3">
                        <div class="bg-amber-100 p-2 rounded-lg text-amber-700">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                        </div>
                        <div>
                            <p class="font-black text-slate-800 text-sm">الأستاذ(ة): ${r.teacherName}</p>
                            <p class="text-[11px] text-gray-500 font-bold">تاريخ التقرير: ${r.date}</p>
                        </div>
                    </div>
                </div>
                
                <div class="space-y-3">
                    <div class="bg-white border-r-4 border-amber-400 p-3 rounded-l-lg shadow-sm">
                        <p class="text-xs text-amber-600 font-bold mb-1 underline">موضوع التقرير/السلوك:</p>
                        <p class="text-sm text-slate-700 leading-relaxed font-semibold">${r.behavior}</p>
                    </div>
                    
                    <div class="bg-blue-50 border-r-4 border-blue-400 p-3 rounded-l-lg">
                        <p class="text-xs text-blue-600 font-bold mb-1 underline">الإجراء المتخذ داخل القسم:</p>
                        <p class="text-sm text-slate-700 italic">${r.action || 'لم يتم ذكر إجراء محدد داخل الفصل.'}</p>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // 4. تحديث أرشيف الملاحظات الخاص بالمختص
    document.getElementById('specialistArchive').innerHTML = specialistHistory.map(h => `
        <div class="p-4 hover:bg-slate-50 transition border-b">
            <div class="flex items-center gap-2 mb-2">
                <span class="bg-teal-100 text-teal-700 px-2 py-0.5 rounded text-[10px] font-bold">${h.category}</span>
                <span class="text-xs text-gray-400 font-bold">${h.date}</span>
                <span class="text-xs text-gray-500 mr-auto">المختص: ${h.specialistName}</span>
                <button onclick="printFollowUpReport('${h._id}')" class="bg-slate-100 text-slate-600 p-1 rounded-lg hover:bg-teal-600 hover:text-white transition shadow-sm">
                    طباعة 🖨️
                </button>
            </div>
            <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-line font-medium">${h.content}</p>
        </div>
    `).join('') || '<p class="p-10 text-gray-400 text-center">لا توجد ملاحظات تتبع سابقة لهذا التلميذ.</p>';
}

window.printFollowUpReport = function(reportId) {
    const report = loadedHistory.find(r => r._id === reportId);
    if (!report) return alert('تعذر العثور على بيانات التقرير');
    const displayClass = report.className || (activeStudent ? activeStudent.className : '................');

    const printArea = document.getElementById('printReportArea');
    printArea.innerHTML = `
        <div dir="rtl" style="font-family: 'Cairo', sans-serif; padding: 20px;">
            ${getOfficialHeaderHTML('تقرير تتبع اجتماعي ونفسي')}
            
            <div style="margin: 20px 0; padding: 15px; border: 1px solid #000; border-radius: 8px;">
                <p><strong>اسم التلميذ(ة):</strong> ${report.studentName}</p>
                <p><strong>القسم:</strong> ${displayClass} | <strong>رمز مسار:</strong> ${report.massarCode}</p>
                <p><strong>تاريخ المقابلة:</strong> ${report.date} | <strong>التصنيف:</strong> ${report.category}</p>
            </div>

            <div style="min-height: 300px; border: 1px solid #eee; padding: 15px; margin-top: 20px; text-align: justify;">
                <h4 style="text-decoration: underline; color: #0d9488;">ملاحظات المختص والتشخيص:</h4>
                <p style="white-space: pre-line; line-height: 1.8;">${report.content}</p>
            </div>

            <div style="margin-top: 60px; display: flex; justify-content: space-between;">
                <div style="text-align: center;">
                    <p><strong>توقيع المختص التربوي</strong></p>
                    <p>${report.specialistName}</p>
                    <p style="margin-top: 40px;">................................</p>
                </div>
                <div style="text-align: center;">
                    <p><strong>توقيع وختم الإدارة</strong></p>
                    <p style="margin-top: 60px;">................................</p>
                </div>
            </div>
        </div>
    `;

    document.getElementById('printReportArea').classList.remove('hidden');
    window.print();
    document.getElementById('printReportArea').classList.add('hidden');
}

async function submitSpecialistReport() {
    const content = document.getElementById('repContent').value.trim();
    const category = document.getElementById('repCategory').value;
    if (!content) return alert('الرجاء كتابة محتوى الملاحظة');

    const report = {
        massarCode: activeStudent.massarCode,
        studentName: activeStudent.name,
        className: activeStudent.className,
        category,
        content
    };

    const res = await apiCall('/api/specialist/reports', 'POST', report);
    if (res) {
        alert('تم حفظ التقرير بنجاح');
        document.getElementById('repContent').value = '';
        openStudentProfile(activeStudent.massarCode);
    }
}

// بدء التشغيل
init();