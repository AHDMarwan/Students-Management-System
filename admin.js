
    const token = localStorage.getItem('mbridge_token');
    let currentUserIdForClasses = null; 
    let editingTeacherId = null; 
    let editingSupervisorId = null;
// --- حفظ معلومات المؤسسة ---
// حفظ المعلومات الجديدة
async function saveSchoolInfo() {
    const info = {
        ministry: document.getElementById('school_ministry').value,
        academy: document.getElementById('school_academy').value,
        direction: document.getElementById('school_direction').value,
        name: document.getElementById('school_name').value
    };
    
    const res = await safeFetch('/api/admin/settings/school', {
        method: 'POST',
        body: JSON.stringify(info)
    });
    
    if (res) alert('تم تحديث بيانات الترويسة بنجاح ✅');
}

// جلب المعلومات عند فتح الصفحة لتعبئة الخانات
async function loadSchoolSettings() {
    const info = await safeFetch('/api/admin/settings/school');
    if (info) {
        document.getElementById('school_ministry').value = info.ministry || '';
        document.getElementById('school_academy').value = info.academy || '';
        document.getElementById('school_direction').value = info.direction || '';
        document.getElementById('school_name').value = info.name || '';
    }
}

// ================= دوال إدارة غياب الأساتذة (خاصة بالمدير الآن) =================
    
    // 1. عند تحميل الصفحة، نضع تاريخ اليوم في الإدخال ونجلب الأساتذة
    document.addEventListener("DOMContentLoaded", () => {
        const dateInput = document.getElementById('ta-date');
        if(dateInput) dateInput.valueAsDate = new Date();
    });

    async function loadTeachersForAbsence() {
        const teachers = await safeFetch('/api/admin/teachers');
        if(teachers) {
            document.getElementById('ta-teacher').innerHTML = '<option value="">-- اختر الأستاذ(ة) --</option>' + teachers.map(t => `<option value="${t._id}">${t.username} (${t.subject})</option>`).join('');
        }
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
        
        if(!teacherId || !date) return alert('المرجو اختيار الأستاذ والتاريخ');
        
        const finalReason = extra ? `${reason} (${extra})` : reason;
        const res = await safeFetch('/api/supervisor/teacher-absence', { 
            method: 'POST', 
            body: JSON.stringify({ teacherId, teacherName, date, duration, reason: finalReason }) 
        });
        
        if(res && res.message) { 
            alert("تم التسجيل بنجاح ✅"); 
            loadTeacherAbsencesTable(); 
            document.getElementById('ta-extra-text').value = ''; 
            document.getElementById('col-extra-info').classList.add('hidden'); 
        }
    }

    async function loadTeacherAbsencesTable() {
        const absences = await safeFetch('/api/supervisor/teacher-absence');
        const tbody = document.getElementById('adminTeacherAbsencesBody');
        
        if (!absences || absences.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-gray-400 font-bold">لا يوجد أي سجل لغياب الأساتذة حالياً.</td></tr>';
            return;
        }

        tbody.innerHTML = absences.map(a => `
            <tr class="border-b hover:bg-rose-50/50 transition" id="row-${a._id}">
                <td class="p-3 font-bold text-gray-800">${a.teacherName.split('(')[0]}</td>
                <td class="p-3 text-gray-600 font-mono text-sm">${a.date}</td>
                <td class="p-3"><span class="bg-rose-100 text-rose-700 px-2 py-1 rounded text-xs font-bold">${a.duration}</span></td>
                <td class="p-3 text-sm text-gray-600">${a.reason || '---'}</td>
                <td class="p-3 text-center space-x-reverse space-x-2">
                    <button onclick="printTeacherTicket('${a._id}')" class="text-blue-600 hover:bg-blue-100 p-1 rounded" title="طباعة">🖨️</button>
                    <button onclick="deleteTeacherAbsence('${a._id}')" class="text-red-600 hover:bg-red-100 p-1 rounded" title="حذف">🗑️</button>
                </td>
            </tr>
        `).join('');
    }

    async function deleteTeacherAbsence(id) {
        if(!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        const res = await safeFetch(`/api/supervisor/teacher-absence/${id}`, { method: 'DELETE' });
        if(res) { loadTeacherAbsencesTable(); }
    }

    function printTeacherTicket(id) {
        const row = document.getElementById(`row-${id}`);
        const name = row.cells[0].innerText; 
        const date = row.cells[1].innerText; 
        const duration = row.cells[2].innerText; 
        const reason = row.cells[3].innerText;
        
        const schoolName = document.getElementById('school_name')?.value || 'إدارة المؤسسة';

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html dir="rtl">
            <head>
                <title>إشعار بغياب أستاذ</title>
                <style>body{font-family:Cairo, sans-serif; padding:20px;}</style>
            </head>
            <body>
                <div style="text-align: center; border-bottom: 2px solid black; padding-bottom: 10px; margin-bottom: 20px;">
                    <h2>المملكة المغربية</h2>
                    <h3>${schoolName}</h3>
                    <h2 style="text-decoration: underline;">وصل إشعار بغياب أستاذ(ة)</h2>
                </div>
                
                <div style="text-align: right; margin-top: 40px; font-size: 16px; line-height: 2.5;">
                    <p><strong>الأستاذ(ة):</strong> <span style="font-size: 18px; border-bottom: 1px dotted #000;">${name}</span></p>
                    <p><strong>تاريخ الغياب:</strong> ${date}</p>
                    <p><strong>مدة الغياب:</strong> ${duration}</p>
                    <p><strong>المبرر / نوع الرخصة:</strong> ${reason}</p>
                </div>
                
                <div style="margin-top: 80px; display: flex; justify-content: space-between; padding: 0 50px;">
                    <p style="font-weight: bold;">توقيع المعني بالأمر</p>
                    <p style="font-weight: bold;">توقيع الإدارة (المدير)</p>
                </div>
                
                <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
            </body>
            </html>
        `);
    }

    function printTeacherAbsenceLog() {
        const absences = document.getElementById('adminTeacherAbsencesBody').innerHTML;
        if (absences.includes('لا يوجد أي سجل')) return alert('لا توجد بيانات للطباعة');
        const schoolName = document.getElementById('school_name')?.value || 'المؤسسة';

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html dir="rtl">
            <head><title>سجل غياب الأساتذة</title><style>body { font-family: 'Cairo', sans-serif; padding: 20px; } table { width: 100%; border-collapse: collapse; margin-top: 20px; } th, td { border: 1px solid #ddd; padding: 12px; text-align: right; } th { background-color: #f3f4f6; font-weight: bold; }</style></head>
            <body>
                <h2 style="text-align:center;">سجل غياب الأساتذة - ${schoolName}</h2>
                <table><thead><tr><th>الأستاذ(ة)</th><th>التاريخ</th><th>المدة</th><th>المبرر / السبب</th></tr></thead><tbody>${absences.replace(/<td class="p-3 text-center space-x-reverse.*?<\/td>/g, '')}</tbody></table>
                <div style="margin-top: 50px; text-align: left; padding-left: 50px;"><p>توقيع الإدارة</p></div>
                <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
            </body></html>
        `);
    }
// لا تنسَ استدعاء loadSchoolSettings() داخل دالة init()

// --- تصدير جميع البيانات إلى Excel ---
async function exportAllData() {
    // جلب البيانات من السيرفر
    const students = await safeFetch('/api/admin/students/all');
    const teachers = await safeFetch('/api/admin/teachers');
    
    if (!students || !teachers) return alert('خطأ في جلب البيانات');

    const wb = XLSX.utils.book_new();
    
    // ورقة التلاميذ
    const wsStudents = XLSX.utils.json_to_sheet(students);
    XLSX.utils.book_append_sheet(wb, wsStudents, "التلاميذ");
    
    // ورقة الأساتذة
    const wsTeachers = XLSX.utils.json_to_sheet(teachers);
    XLSX.utils.book_append_sheet(wb, wsTeachers, "الأساتذة");

    // تحميل الملف
    XLSX.writeFile(wb, `MadrassaBridge_Backup_${new Date().toLocaleDateString()}.xlsx`);
}

// --- مسح شامل للبيانات ---
async function clearSystemData() {
    const confirmText = "مسح الكل";
    const userInput = prompt(`تحذير: هذا الإجراء سيحذف كل شيء! اكتب "${confirmText}" للتأكيد:`);
    
    if (userInput === confirmText) {
        const res = await safeFetch('/api/admin/system/clear-all', { method: 'DELETE' });
        if (res) {
            alert('تمت تهيئة النظام ومسح جميع البيانات بنجاح.');
            location.reload();
        }
    } else {
        alert('تم إلغاء العملية.');
    }
}


    async function safeFetch(url, options = {}) {
        try {
            const res = await fetch(url, {
                ...options,
                headers: { ...options.headers, 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
            });
            if (res.status === 401) { alert('انتهت الجلسة'); location.href = 'login.html'; return null; }
            return JSON.parse(await res.text());
        } catch (err) { return null; }
    }

async function init() {
    // 1. التحقق من وجود التوكن (الأمان)
    if (!token) { 
        location.href = 'login.html'; 
        return; 
    }
    
    // 2. تحميل البيانات الإدارية الأساسية في التبويبات الأخرى
    loadTeachers();
    loadSupervisors();
    loadAdminTeacherAbsences();
    loadTeachersForAbsence();
    loadTeacherAbsencesTable();
    loadSchoolSettings();
    loadSpecialists();
    
    // 3. جلب الإحصائيات الشاملة من السيرفر
    const stats = await safeFetch('/api/admin/stats');
    
    if (stats) {
        // --- أ: الإحصائيات العددية للمؤسسة ---
        document.getElementById('stat-classes').innerText = stats.classesCount || 0;
        document.getElementById('stat-students').innerText = stats.studentsCount || 0;
        document.getElementById('stat-teachers').innerText = stats.teachersCount || 0;
        document.getElementById('stat-supervisors').innerText = stats.supervisorsCount || 0;

        // --- ب: إحصائيات غياب التلاميذ العامة (البطاقات الملونة) ---
        if (stats.absStats) {
            document.getElementById('abs-total').innerText = stats.absStats.total || 0;
            document.getElementById('abs-justified').innerText = stats.absStats.justified || 0;
            document.getElementById('abs-unjustified').innerText = stats.absStats.unjustified || 0;
            document.getElementById('abs-worst').innerText = stats.absStats.worstClass || "---";
            document.getElementById('abs-alerts').innerText = stats.absStats.alerts || 0;
        }

        // --- ج: إحصائيات الغياب حسب النوع (ذكر / أنثى) ---
        if (stats.genderStats) {
            const total = stats.absStats.total || 1; // تجنب القسمة على صفر
            const maleCount = stats.genderStats['ذكر'] || 0;
            const femaleCount = stats.genderStats['أنثى'] || 0;
            const malePercent = Math.round((maleCount / total) * 100);
            const femalePercent = Math.round((femaleCount / total) * 100);

            const genderContainer = document.getElementById('gender-stats-container');
            if (genderContainer) {
                genderContainer.innerHTML = `
                    <div class="space-y-2">
                        <div class="flex justify-between text-sm font-bold text-blue-600">
                            <span>♂️ ذكر</span>
                            <span>${maleCount} ساعة (${malePercent}%)</span>
                        </div>
                        <div class="w-full bg-blue-100 rounded-full h-4 overflow-hidden">
                            <div class="bg-blue-500 h-full rounded-full transition-all duration-1000 shadow-sm" style="width: ${malePercent}%"></div>
                        </div>
                    </div>
                    <div class="space-y-2 mt-6">
                        <div class="flex justify-between text-sm font-bold text-pink-600">
                            <span>♀️ أنثى</span>
                            <span>${femaleCount} ساعة (${femalePercent}%)</span>
                        </div>
                        <div class="w-full bg-pink-100 rounded-full h-4 overflow-hidden">
                            <div class="bg-pink-500 h-full rounded-full transition-all duration-1000 shadow-sm" style="width: ${femalePercent}%"></div>
                        </div>
                    </div>
                `;
            }
        }

        // --- د: إحصائيات الأساتذة الأكثر تسجيلاً للغياب (التصنيف) ---
        if (stats.topTeachers) {
            const teacherContainer = document.getElementById('teacher-stats-container');
            if (teacherContainer) {
                // نأخذ أعلى قيمة لتكون هي المقياس (100%) في الرسم البياني
                const maxCount = stats.topTeachers.length > 0 ? stats.topTeachers[0].count : 1;
                
                teacherContainer.innerHTML = stats.topTeachers.map(t => {
                    const percent = Math.round((t.count / maxCount) * 100);
                    return `
                        <div class="group">
                            <div class="flex justify-between text-xs font-bold text-gray-700 mb-1.5">
                                <span class="group-hover:text-orange-600 transition">${t.name}</span>
                                <span class="bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full text-[10px]">${t.count} حصة</span>
                            </div>
                            <div class="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                                <div class="bg-gradient-to-l from-orange-400 to-orange-500 h-full rounded-full transition-all duration-700" style="width: ${percent}%"></div>
                            </div>
                        </div>
                    `;
                }).join('');
                
                if (stats.topTeachers.length === 0) {
                    teacherContainer.innerHTML = '<p class="text-center text-gray-400 py-4 font-bold">لا توجد بيانات غياب مسجلة بعد</p>';
                }
            }
        }
    }

    // 4. تحميل قائمة الأقسام في القائمة المنسدلة للبحث
    const classes = await safeFetch('/api/admin/classes');
    if (classes) {
        const selector = document.getElementById('classSelector');
        if (selector) {
            selector.innerHTML = '<option value="">🔍 تصفية حسب القسم...</option>' + 
                classes.map(c => `<option value="${c}">${c}</option>`).join('');
        }
    }
}
  
    // ================= دالة جلب وعرض غياب الأساتذة =================
    async function loadAdminTeacherAbsences() {
        const absences = await safeFetch('/api/supervisor/teacher-absence');
        const tbody = document.getElementById('adminTeacherAbsencesBody');
        
        if (!absences || absences.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="p-6 text-center text-gray-400 font-bold">لا يوجد أي سجل لغياب الأساتذة حالياً.</td></tr>';
            return;
        }

        tbody.innerHTML = absences.map(a => `
            <tr class="border-b hover:bg-rose-50/50 transition">
                <td class="p-3 font-bold text-gray-800">${a.teacherName.split('(')[0]}</td>
                <td class="p-3 text-gray-600 font-mono text-sm">${a.date}</td>
                <td class="p-3">
                    <span class="bg-rose-100 text-rose-700 px-2 py-1 rounded text-xs font-bold">${a.duration}</span>
                </td>
                <td class="p-3 text-sm text-gray-600">${a.reason || '---'}</td>
            </tr>
        `).join('');
    }
    // ===============================================================
// إضافة مختص تربوي جديد
async function addSpecialist() {
    const username = document.getElementById('spec_username').value.trim();
    const password = document.getElementById('spec_password').value;
    if (!username || !password) return alert('أدخل اسم المستخدم وكلمة المرور');
    
    const res = await safeFetch('/api/admin/specialists', { 
        method: 'POST', 
        body: JSON.stringify({ username, password }) 
    });
    
    if (res) {
        document.getElementById('spec_username').value = '';
        document.getElementById('spec_password').value = '';
        loadSpecialists(); // تحديث الجدول
        alert('تمت إضافة المختص بنجاح');
    }
}

// جلب وعرض قائمة المختصين
async function loadSpecialists() {
    const specs = await safeFetch('/api/admin/specialists');
    if (!specs) return;
    
    document.getElementById('specialistsListTable').innerHTML = specs.map(s => `
        <tr class="hover:bg-teal-50/50 border-b transition">
            <td class="p-3 font-bold text-teal-900">${s.username}</td>
            <td class="p-3 text-center">
                <button onclick="deleteUser('${s._id}', 'specialist')" class="bg-red-600 text-white text-xs px-3 py-1 rounded hover:bg-red-700">حذف الحساب</button>
            </td>
        </tr>
    `).join('');
}

// تحديث دالة init لتشمل تحميل المختصين
// (أضف loadSpecialists() داخل دالة init)
    // دالة البحث الذكية
    async function filterStudents() {
        const searchTerm = document.getElementById('studentSearchInput').value.trim();
        let cls = document.getElementById('classSelector').value;

        if (!searchTerm && !cls) { document.getElementById('studentBody').innerHTML = ''; return; }
        if (!cls && searchTerm) { cls = 'all'; }

        const url = `/api/admin/students/${encodeURIComponent(cls)}?search=${encodeURIComponent(searchTerm)}`;
        const students = await safeFetch(url);
        renderStudentTable(students);
    }

    function renderStudentTable(students) {
        const tableBody = document.getElementById('studentBody');
        if (!students || students.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="3" class="p-6 text-center text-red-500 font-bold">لا توجد نتائج مطابقة لعملية البحث 🚫</td></tr>`;
            return;
        }

        tableBody.innerHTML = students.map(s => `
            <tr class="border-b hover:bg-indigo-50/30 transition">
                <td class="p-3 text-gray-800 font-semibold flex items-center gap-2">
                    ${s.name}
                    <span class="bg-gray-200 text-gray-600 text-[10px] px-2 py-0.5 rounded-md border">${s.className}</span>
                </td>
                <td class="p-3 text-gray-600 font-mono">${s.massarCode}</td>
                <td class="p-3 font-bold text-indigo-700 text-center tracking-wider text-lg">${s.parentPin || '----'}</td>
            </tr>
        `).join('');
    }

    async function loadTable() {
        const cls = document.getElementById('classSelector').value;
        const searchInput = document.getElementById('studentSearchInput');
        searchInput.value = ''; 
        if (!cls) { document.getElementById('studentBody').innerHTML = ''; return; }
        const students = await safeFetch(`/api/admin/students/${encodeURIComponent(cls)}`);
        renderStudentTable(students);
    }

    // ================= إسناد الأقسام =================
    async function openClassModal(id, name, assigned) {
        currentUserIdForClasses = id; document.getElementById('currentUserName').innerText = name; document.getElementById('classModal').classList.remove('hidden');
        const classes = await safeFetch('/api/admin/classes'); if (!classes) return;
        const assignedArray = assigned ? assigned.split(',') : [];
        document.getElementById('classesChecklist').innerHTML = classes.map(c => `
            <label class="group flex items-center gap-3 p-2 bg-white border rounded-lg cursor-pointer hover:border-indigo-500 transition">
                <input type="checkbox" value="${c}" ${assignedArray.includes(c) ? 'checked' : ''} class="class-checkbox w-4 h-4 text-indigo-600 rounded">
                <span class="text-sm font-bold text-gray-700 group-hover:text-indigo-700">${c}</span>
            </label>
        `).join('');
    }

    function closeClassModal() { document.getElementById('classModal').classList.add('hidden'); currentUserIdForClasses = null; }

    async function saveUserClasses() {
        if (!currentUserIdForClasses) return;
        const selectedClasses = Array.from(document.querySelectorAll('.class-checkbox:checked')).map(cb => cb.value);
        const res = await safeFetch('/api/admin/users/classes', { method: 'POST', body: JSON.stringify({ userId: currentUserIdForClasses, classes: selectedClasses }) });
        if (res) { closeClassModal(); loadTeachers(); loadSupervisors(); }
    }

    // ================= الحراسة العامة =================
    async function addSupervisor() {
        const username = document.getElementById('s_username').value.trim();
        const password = document.getElementById('s_password').value;
        if (!username || !password) return alert('أدخل اسم المستخدم وكلمة المرور');
        const res = await safeFetch('/api/admin/supervisors', { method: 'POST', body: JSON.stringify({ username, password }) });
        if (res) { document.getElementById('s_username').value = ''; document.getElementById('s_password').value = ''; loadSupervisors(); init(); }
    }

    async function loadSupervisors() {
        const sups = await safeFetch('/api/admin/supervisors'); if (!sups) return;
        document.getElementById('supervisorsListTable').innerHTML = sups.map(s => `
            <tr class="hover:bg-purple-50/50 border-b transition">
                <td class="p-3 font-bold text-purple-900">${s.username}</td>
                <td class="p-3 text-xs text-gray-400">********</td> 
                <td class="p-3 flex flex-wrap gap-1">${(s.assignedClasses || []).length > 0 ? s.assignedClasses.map(c => `<span class="bg-purple-100 text-purple-800 text-[11px] px-2 py-0.5 rounded-md font-bold">${c}</span>`).join('') : '<span class="text-gray-400 text-xs">لا توجد أقسام</span>'}</td>
                <td class="p-3 text-center">
                    <button onclick="openClassModal('${s._id}', '${s.username}', '${(s.assignedClasses || []).join(',')}')" class="bg-indigo-600 text-white text-xs px-2 py-1 rounded">إسناد الأقسام</button>
                    <button onclick="openEditSupervisorModal('${s._id}', '${s.username}')" class="bg-yellow-500 text-white text-xs px-2 py-1 rounded">تعديل</button>
                    <button onclick="deleteSupervisor('${s._id}')" class="bg-red-600 text-white text-xs px-2 py-1 rounded">حذف</button>
                </td>
            </tr>
        `).join('');
    }

    function openEditSupervisorModal(id, username) { editingSupervisorId = id; document.getElementById('e_s_username').value = username; document.getElementById('e_s_password').value = ''; document.getElementById('editSupervisorModal').classList.remove('hidden'); }
    function closeEditSupervisorModal() { document.getElementById('editSupervisorModal').classList.add('hidden'); }
    async function updateSupervisorData() { const username = document.getElementById('e_s_username').value.trim(); const password = document.getElementById('e_s_password').value; if (!username) return alert('الاسم مطلوب'); const res = await safeFetch(`/api/admin/supervisors/${editingSupervisorId}`, { method: 'PUT', body: JSON.stringify({ username, password }) }); if (res) { closeEditSupervisorModal(); loadSupervisors(); } }
    async function deleteSupervisor(id) { if (!confirm('تأكيد الحذف؟')) return; const res = await safeFetch(`/api/admin/supervisors/${id}`, { method: 'DELETE' }); if (res) { loadSupervisors(); init(); } }

    // ================= الأساتذة =================
    async function addTeacherManual() {
        const username = document.getElementById('t_username').value.trim(); const password = document.getElementById('t_password').value; const subject = document.getElementById('t_subject').value;
        if (!username || !password || !subject) return alert('املأ جميع الحقول');
        const res = await safeFetch('/api/admin/teachers/bulk', { method: 'POST', body: JSON.stringify({ teachers: [{ username, password, subject }] }) });
        if (res) { document.getElementById('t_username').value = ''; document.getElementById('t_password').value = ''; document.getElementById('t_subject').value = ''; loadTeachers(); init(); }
    }

    async function loadTeachers() {
        const teachers = await safeFetch('/api/admin/teachers'); if (!teachers) return;
        document.getElementById('teachersListTable').innerHTML = teachers.map(t => `
            <tr class="hover:bg-orange-50/50 border-b transition">
                <td class="p-3 font-bold text-orange-900">${t.username}</td>
                <td class="p-3 text-sm text-gray-700">${t.subject}</td>
                <td class="p-3 text-xs text-gray-400">********</td> 
                <td class="p-3 flex flex-wrap gap-1">${(t.assignedClasses || []).length > 0 ? t.assignedClasses.map(c => `<span class="bg-orange-100 text-orange-800 text-[11px] px-2 py-0.5 rounded-md font-bold">${c}</span>`).join('') : '<span class="text-gray-400 text-xs">لا توجد أقسام</span>'}</td>
                <td class="p-3 text-center">
                    <button onclick="openClassModal('${t._id}', '${t.username}', '${(t.assignedClasses || []).join(',')}')" class="bg-indigo-600 text-white text-xs px-2 py-1 rounded">الأقسام</button>
                    <button onclick="openEditTeacherModal('${t._id}', '${t.username}', '${t.subject}')" class="bg-yellow-500 text-white text-xs px-2 py-1 rounded">تعديل</button>
                    <button onclick="deleteTeacher('${t._id}')" class="bg-red-600 text-white text-xs px-2 py-1 rounded">حذف</button>
                </td>
            </tr>
        `).join('');
    }



/**
 * دالة استدعاء التحليل الذكي للتقارير السلوكية عبر Groq API
 */
async function runAIAnalysis() {
    const aiBtn = document.getElementById('aiBtn');
    const aiLoader = document.getElementById('aiLoader');
    const aiOutput = document.getElementById('aiOutput');
    const token = localStorage.getItem('mbridge_token');

    // 1. تفعيل حالة التحميل (Loading)
    aiBtn.disabled = true;
    aiBtn.classList.add('opacity-75', 'cursor-not-allowed');
    aiLoader.classList.remove('hidden');
    aiOutput.classList.add('hidden'); // إخفاء النتائج السابقة

    try {
        // 2. طلب التحليل من السيرفر
        const response = await fetch('/api/admin/ai-analytics', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'فشل الاتصال بمحرك الذكاء الاصطناعي');
        }

        // 3. عرض النتائج وتنسيقها
        // نقوم بتحويل النص المكتوب بصيغة Markdown بسيطة إلى فقرات HTML
        const formattedAnalysis = data.analysis
            .replace(/\n/g, '<br>') // تحويل السطور الجديدة
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>'); // تحويل النص العريض

        aiOutput.innerHTML = `
            <div class="flex items-center gap-2 mb-4 text-indigo-700">
                <span class="text-xl">📋</span>
                <span class="font-bold">تقرير التحليل الذكي للظواهر التربوية:</span>
            </div>
            <div class="text-gray-800 leading-relaxed text-right">
                ${formattedAnalysis}
            </div>
            <div class="mt-4 pt-4 border-t border-dashed border-gray-200 text-xs text-gray-400 italic">
                تم توليد هذا التقرير استناداً إلى آخر التقارير السلوكية المسجلة في المؤسسة.
            </div>
        `;

        // 4. إظهار النتيجة بأنيميشن بسيط
        aiOutput.classList.remove('hidden');
        aiOutput.classList.add('animate-slide-up');

    } catch (error) {
        console.error("AI Analysis Error:", error);
        alert("⚠️ عذراً، تعذر إتمام التحليل الذكي حالياً. تأكد من وجود تقارير سلوكية مسجلة ومن اتصال السيرفر بـ Groq.");
    } finally {
        // 5. إعادة زر التفعيل للحالة الطبيعية
        aiBtn.disabled = false;
        aiBtn.classList.remove('opacity-75', 'cursor-not-allowed');
        aiLoader.classList.add('hidden');
    }
}

async function analyzeAndPrintStudent(massarCode) {
    const btn = event.currentTarget;
    const originalText = btn.innerHTML;
    btn.innerHTML = "جاري التحليل...";
    btn.disabled = true;

    try {
        const response = await fetch(`/api/admin/student-ai-report/${massarCode}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('mbridge_token')}` }
        });
        const data = await response.json();

        if (data.analysis) {
            // جلب معلومات المؤسسة المحفوظة في الإعدادات
            const school = JSON.parse(localStorage.getItem('school_info') || '{}');
            
            const printHtml = `
                <div style="border: 2px solid #000; padding: 20px; font-family: 'Cairo', sans-serif;">
                    <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #000; pb-4 mb-4">
                        <div style="font-size: 12px;">
                            <p>${school.ministry || 'وزارة التربية الوطنية'}</p>
                            <p>${school.academy || 'الأكاديمية الجهوية'}</p>
                            <p>${school.name || 'اسم المؤسسة'}</p>
                        </div>
                        <div style="text-align: center;">
                            <h2 style="font-size: 18px; font-weight: bold;">تقرير التحليل التربوي الشامل</h2>
                            <p>السنة الدراسية: 2025 / 2026</p>
                        </div>
                    </div>
                    
                    <div style="margin: 20px 0; background: #f3f4f6; padding: 10px;">
                        <p><strong>اسم التلميذ(ة):</strong> ${data.studentInfo.name}</p>
                        <p><strong>رقم مسار:</strong> ${data.studentInfo.massarCode}</p>
                        <p><strong>القسم:</strong> ${data.studentInfo.className}</p>
                    </div>

                    <div style="line-height: 1.8; text-align: justify;">
                        <h3 style="text-decoration: underline;">نتائج التحليل المدعم بالذكاء الاصطناعي:</h3>
                        <p>${data.analysis.replace(/\n/g, '<br>')}</p>
                    </div>

                    <div style="margin-top: 50px; display: flex; justify-content: space-between;">
                        <div>توقيع السيد المدير: ....................</div>
                        <div>توقيع المختص التربوي: ....................</div>
                    </div>
                </div>
            `;

            document.getElementById('printStudentReport').innerHTML = printHtml;
            document.getElementById('printStudentReport').classList.remove('hidden');
            
            // فتح نافذة الطباعة
            window.print();
            
            document.getElementById('printStudentReport').classList.add('hidden');
        }
    } catch (err) {
        alert("خطأ في الاتصال بالسيرفر");
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}


async function runFullStudentAI() {
    const input = document.getElementById('massarSearchInput');
    const massar = input.value.trim().toUpperCase();
    if (!massar) return alert("يرجى إدخال رقم مسار أولاً");

    const btn = document.getElementById('aiBtn');
    const btnText = document.getElementById('btnText');
    const loader = document.getElementById('aiLoader');
    const resultBox = document.getElementById('aiResultBox');
    const body = document.getElementById('aiBody');

    // تفعيل حالة التحميل
    btn.disabled = true;
    btnText.innerText = "جاري جلب البيانات...";
    loader.classList.remove('hidden');
    resultBox.classList.add('hidden');

    try {
        const response = await fetch(`/api/admin/student-ai-report/${massar}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('mbridge_token')}` }
        });
        const data = await response.json();

        if (data.error) throw new Error(data.error);

        // 1. عرض النتيجة في الواجهة
        document.getElementById('resTitle').innerText = `تحليل المسار الدراسي لـ: ${data.studentInfo.name}`;
        body.innerHTML = data.analysis.replace(/\n/g, '<br>');
        resultBox.classList.remove('hidden');

        // 2. تجهيز قالب الطباعة
        const school = JSON.parse(localStorage.getItem('school_info') || '{}');
        document.getElementById('printHeader').innerHTML = `
            <div><p>${school.ministry || 'وزارة التربية الوطنية'}</p><p>${school.name || 'المؤسسة'}</p></div>
            <div style="text-align:center"><h2>تقرير تحليل السلوك والغياب</h2></div>
        `;
        document.getElementById('printStudentInfo').innerHTML = `
            <p><strong>التلميذ:</strong> ${data.studentInfo.name} | <strong>القسم:</strong> ${data.studentInfo.className}</p>
            <p><strong>إجمالي الغيابات المسجلة:</strong> ${data.stats.totalAbsence} حصص</p>
        `;
        document.getElementById('printContent').innerHTML = data.analysis.replace(/\n/g, '<br>');

    } catch (err) {
        alert("خطأ: " + err.message);
    } finally {
        btn.disabled = false;
        btnText.innerText = "توليد تقرير رسمي";
        loader.classList.add('hidden');
    }
}

async function fetchStudentAIReport() {
    const massarCode = document.getElementById('aiSearchInput').value.trim().toUpperCase();
    if (!massarCode) return alert("يرجى إدخال رقم مسار");

    const btn = document.getElementById('aiBtn');
    const spinner = document.getElementById('aiSpinner');
    const card = document.getElementById('aiResultCard');
    const body = document.getElementById('aiTextBody');

    // حالة التحميل
    btn.disabled = true;
    spinner.classList.remove('hidden');
    card.classList.add('hidden');

    try {
        const response = await fetch(`/api/admin/student-ai-report/${massarCode}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('mbridge_token')}` }
        });
        const data = await response.json();

        if (data.error) throw new Error(data.error);

        // تعبئة البيانات
        document.getElementById('stName').innerText = data.student.name;
        document.getElementById('stInfo').innerText = `القسم: ${data.student.className} | مجموع الغيابات: ${data.absencesCount}`;
        
        // تنسيق النص
        body.innerHTML = data.analysis
            .split('\n').map(line => `<p>${line}</p>`).join('')
            .replace(/\*\*(.*?)\*\*/g, '<strong class="text-indigo-900">$1</strong>');

        card.classList.remove('hidden');
        card.scrollIntoView({ behavior: 'smooth' });

    } catch (err) {
        alert("خطأ: " + err.message);
    } finally {
        btn.disabled = false;
        spinner.classList.add('hidden');
    }
}
async function downloadArchivedPDF() {
    const archived = await safeFetch('/api/admin/students/archived');
    
    // تأكد من وجود بيانات
    if (!archived || archived.length === 0) {
        alert('لا يوجد تلاميذ مؤرشفون حالياً. (تأكد من رفع ملف إكسيل ينقصه تلاميذ موجودون سابقاً في النظام)');
        return;
    }

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html dir="rtl">
        <head>
            <title>تقرير التلاميذ المنقطعين</title>
            <style>
                body { font-family: 'Arial', sans-serif; padding: 30px; line-height: 1.6; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #333; padding: 10px; text-align: center; }
                th { background-color: #eee; font-weight: bold; }
                .header { text-align: center; margin-bottom: 30px; border-bottom: 3px double #000; padding-bottom: 10px; }
                .footer { margin-top: 50px; display: flex; justify-content: space-between; }
            </style>
        </head>
        <body>
            <div class="header">
                <h2>المملكة المغربية</h2>
                <h3>سجل التلاميذ المنقطعين / مؤرشفين تاريخياً</h3>
                <p>تاريخ استخراج التقرير: ${new Date().toLocaleDateString('ar-MA')}</p>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>الاسم الكامل</th>
                        <th>رمز مسار</th>
                        <th>آخر قسم</th>
                        <th>تاريخ الانقطاع/الأرشفة</th>
                    </tr>
                </thead>
                <tbody>
                    ${archived.map((s, idx) => `
                        <tr>
                            <td>${idx + 1}</td>
                            <td>${s.name}</td>
                            <td>${s.massarCode}</td>
                            <td>${s.className}</td>
                            <td>${s.archivedDate ? new Date(s.archivedDate).toLocaleDateString('ar-MA') : '---'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div class="footer">
                <p>توقيع مدير المؤسسة</p>
                <p>ختم المؤسسة</p>
            </div>
            <script>
                setTimeout(() => { window.print(); window.close(); }, 700);
            </script>
        </body>
        </html>
    `);
}


    function openEditTeacherModal(id, username, subject) { editingTeacherId = id; document.getElementById('e_t_username').value = username; document.getElementById('e_t_subject').value = subject; document.getElementById('e_t_password').value = ''; document.getElementById('editTeacherModal').classList.remove('hidden'); }
    function closeEditTeacherModal() { document.getElementById('editTeacherModal').classList.add('hidden'); }
    async function updateTeacherData() { const username = document.getElementById('e_t_username').value.trim(); const subject = document.getElementById('e_t_subject').value; const password = document.getElementById('e_t_password').value; if (!username || !subject) return alert('تأكد من البيانات'); const res = await safeFetch(`/api/admin/teachers/${editingTeacherId}`, { method: 'PUT', body: JSON.stringify({ username, subject, password }) }); if (res) { closeEditTeacherModal(); loadTeachers(); } }
    async function deleteTeacher(id) { if (!confirm('تأكيد الحذف؟')) return; const res = await safeFetch(`/api/admin/teachers/${id}`, { method: 'DELETE' }); if (res) { loadTeachers(); init(); } }

    // ================= استيراد التلاميذ =================


    async function importExcel() {
    const fileInput = document.getElementById('excelFile');
    const file = fileInput.files[0]; 
    if (!file) return alert('المرجو اختيار ملف Excel.');
    
    document.getElementById('importBtn').innerText = 'جاري تحليل البيانات...'; 
    document.getElementById('importBtn').disabled = true;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            let allStudents = [];
            
            workbook.SheetNames.forEach(sheetName => {
                const worksheet = workbook.Sheets[sheetName];
                // قراءة الورقة كصفوف (مصفوفة ثنائية)
                const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });

                if (rows.length < 10) return;

                // 1. البحث الديناميكي عن سطر العناوين ومواقع الأعمدة
                let hIdx = -1;
                let colMassar = -1, colLast = -1, colFirst = -1;

                // نبحث في أول 20 سطر عن العناوين
                for (let i = 0; i < Math.min(rows.length, 20); i++) {
                    const row = rows[i];
                    if (row) {
                        colMassar = row.findIndex(c => c && c.toString().includes("الرمز"));
                        colLast = row.findIndex(c => c && c.toString().includes("النسب"));
                        colFirst = row.findIndex(c => c && c.toString().includes("الإسم"));
                        colSex = row.findIndex(c => c && c.toString().includes("النوع")); // البحث عن عمود النوع

                        if (colMassar !== -1) {
                            hIdx = i; // وجدنا سطر العنوان
                            break;
                        }
                    }
                }

                // إذا لم نجد عمود الرمز، نحاول البحث بكلمة "مسار" كخطة بديلة
                if (hIdx === -1) {
                    for (let i = 0; i < Math.min(rows.length, 20); i++) {
                        const row = rows[i];
                        colMassar = row.findIndex(c => c && c.toString().toLowerCase().includes("massar"));
                        if (colMassar !== -1) { hIdx = i; break; }
                    }
                }

                if (hIdx === -1) {
                    console.warn(`تعذر العثور على سطر العناوين في ورقة: ${sheetName}`);
                    return;
                }

                // 2. استخراج البيانات بناءً على المواقع التي وجدناها
                for (let i = hIdx + 1; i < rows.length; i++) {
                    const row = rows[i];
                    if (row && row[colMassar] && row[colMassar].toString().trim() !== "") {
                        // تنظيف رمز مسار من أي مسافات
                        const mCode = row[colMassar].toString().trim();
                        
                        // جلب الاسم والنسب (إذا لم يجد العمود سيضع نص فارغ)
                        const lName = colLast !== -1 ? row[colLast].toString().trim() : "";
                        const fName = colFirst !== -1 ? row[colFirst].toString().trim() : "";
                        const sexVal = colSex !== -1 ? row[colSex].toString().trim() : ""; // استخراج النوع


                        allStudents.push({ 
                            massarCode: mCode, 
                            name: `${fName} ${lName}`.trim(), 
                            sex: sexVal, // إرسال النوع للسيرفر
                            className: sheetName.trim() 
                        });
                    }
                }
            });

            if (allStudents.length === 0) {
                alert("تعذر استخراج البيانات. تأكد من أن الملف يحتوي على أعمدة 'الرمز' و 'الإسم' و 'النسب'.");
                return;
            }

            console.log("تم استخراج:", allStudents.length, "تلميذ");

            // 3. إرسال البيانات للسيرفر
            const result = await safeFetch('/api/admin/students/sync', { 
                method: 'POST', 
                body: JSON.stringify({ students: allStudents }) 
            });

            if (result) {
                alert(result.message);
                init(); 
            }

        } catch (err) {
            console.error("Excel Error:", err);
            alert("خطأ برمي: " + err.message);
        } finally {
            document.getElementById('importBtn').innerText = 'رفع ومعالجة الملف'; 
            document.getElementById('importBtn').disabled = false;
            fileInput.value = "";
        }
    };
    reader.readAsArrayBuffer(file);
}
    init();
