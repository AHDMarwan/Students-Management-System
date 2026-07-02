const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jwt-simple');
const cors = require('cors');

const app = express();
const JWT_SECRET = 'mbridge_secret_2026';

app.use(express.json({ limit: '50mb' }));
app.use(cors());
app.use(express.static(__dirname));

mongoose.connect('mongodb://127.0.0.1:27017/madrassa_bridge');

const Student = mongoose.model('Student', new mongoose.Schema({
    massarCode: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    className: { type: String, required: true },
    sex: { type: String }, // الحقل الجديد
    parentPin: { type: String },
    isArchived: { type: Boolean, default: false },
    archivedDate: { type: Date }
}));

const Setting = mongoose.model('Setting', new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    value: mongoose.Schema.Types.Mixed
}));

const User = mongoose.model('User', new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['Admin', 'Teacher', 'Supervisor', 'Specialist'] },
    subject: { type: String }, 
    assignedClasses: { type: [String], default: [] } 
}));



const Attendance = mongoose.model('Attendance', new mongoose.Schema({
    teacherId: { type: String, required: true },
    teacherName: { type: String, required: true },
    subject: { type: String, required: true },
    className: { type: String, required: true },
    date: { type: String, required: true },
    session: { type: String, required: true }, 
    absentStudents: { type: Array, default: [] } 
}));

// ================= نموذج (Model) غياب الأساتذة =================
const TeacherAbsence = mongoose.model('TeacherAbsence', new mongoose.Schema({
    teacherId: { type: String },
    teacherName: { type: String, required: true },
    date: { type: String, required: true },
    duration: { type: String, required: true }, // مثال: ساعتان، 90 يوم...
    reason: { type: String } // المبرر + التفاصيل
}));

// Middleware
const auth = (req, res, next) => {
    try {
        const header = req.headers.authorization;
        if (!header) return res.status(401).json({ error: 'No token provided' });
        const token = header.split(' ')[1];
        const decoded = jwt.decode(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (e) { 
        res.status(401).json({ error: 'Invalid token' }); 
    }
};

// ================= مسارات النظام الأساسية =================
app.post('/api/login', async (req, res) => {
    const user = await User.findOne({ username: req.body.username });
    if (user && bcrypt.compareSync(req.body.password, user.password)) {
        const token = jwt.encode({ id: user._id, role: user.role, username: user.username }, JWT_SECRET);
        res.json({ token, role: user.role });
    } else {
        res.status(401).json({ error: 'خطأ في الدخول' });
    }
});

// جلب الحالات المستعجلة للمختص (تلاميذ لديهم غياب مكثف أو تقارير سلوك)
app.get('/api/specialist/dashboard-cases', auth, async (req, res) => {
    try {
        // 1. جلب كل الغيابات
        const allAttendance = await Attendance.find({});
        const absenceMap = {};

        allAttendance.forEach(rec => {
            rec.absentStudents.forEach(s => {
                if (!absenceMap[s.massarCode]) {
                    absenceMap[s.massarCode] = { name: s.name, className: rec.className, hours: 0 };
                }
                absenceMap[s.massarCode].hours += 1;
            });
        });

        // تصفية التلاميذ الذين تجاوز غيابهم 10 ساعات (حالات حرجة)
        const criticalAbsences = Object.keys(absenceMap)
            .map(code => ({ massarCode: code, ...absenceMap[code] }))
            .filter(s => s.hours >= 10)
            .sort((a, b) => b.hours - a.hours);

        // 2. جلب آخر تقارير السلوك من الأساتذة
        const behaviorReports = await BehaviorReport.find({}).sort({ createdAt: -1 }).limit(20);

        res.json({ criticalAbsences, behaviorReports });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// إنشاء مختص تربوي
app.post('/api/admin/specialists', auth, async (req, res) => {
    try {
        const hashedPassword = bcrypt.hashSync(req.body.password || '123456', 10);
        await User.updateOne(
            { username: req.body.username.trim() },
            { $set: { role: 'Specialist', password: hashedPassword } },
            { upsert: true }
        );
        res.json({ message: 'تم إنشاء حساب المختص' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// جلب قائمة المختصين
app.get('/api/admin/specialists', auth, async (req, res) => {
    res.json(await User.find({ role: 'Specialist' }));
});

app.post('/api/admin/students/sync', auth, async (req, res) => {
    try {
        const incomingStudents = req.body.students;
        if (!incomingStudents || incomingStudents.length === 0) {
            return res.status(400).json({ error: 'قائمة التلاميذ فارغة' });
        }

        const incomingCodes = incomingStudents.map(s => s.massarCode.trim());
        // تحديد الأقسام التي تم رفعها في هذا الملف فقط
        const incomingClasses = [...new Set(incomingStudents.map(s => s.className))];

        // 1. الأرشفة الذكية:
        // نؤرشف فقط التلاميذ الذين (ينتمون للأقسام المرفوعة حالياً) و (غير موجودين في الملف الجديد)
        const archiveResult = await Student.updateMany(
            { 
                className: { $in: incomingClasses }, // الأقسام المتأثرة بالتحديث فقط
                massarCode: { $nin: incomingCodes }, // غير الموجودين في القائمة الجديدة
                isArchived: { $ne: true } 
            },
            { 
                $set: { 
                    isArchived: true, 
                    archivedDate: new Date() 
                } 
            }
        );

        // 2. تحديث البيانات أو الإضافة (تغيير القسم يتم هنا تلقائياً)
        const bulkOps = incomingStudents.map(s => ({
            updateOne: {
                filter: { massarCode: s.massarCode.trim() },
                update: { 
                    $set: { 
                        name: s.name.trim(), 
                        className: s.className, // هنا يتغير القسم إذا انتقل التلميذ
                        sex: s.sex,
                        isArchived: false 
                    },
                    $setOnInsert: { 
                        parentPin: Math.floor(1000 + Math.random() * 9000).toString() 
                    }
                },
                upsert: true
            }
        }));

        await Student.bulkWrite(bulkOps);
        
        res.json({ 
            message: `نجحت المزامنة: تم تحديث البيانات وأرشفة ${archiveResult.modifiedCount} تلاميذ منقطعين من الأقسام المرفوعة.` 
        });

    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// مسار جلب التلاميذ المؤرشفين (لتحميلهم PDF)
app.get('/api/admin/students/archived', auth, async (req, res) => {
    const archived = await Student.find({ isArchived: true }).sort({ archivedDate: -1 });
    res.json(archived);
});

// --- 1. تعريف موديل التقارير ---
const BehaviorReport = mongoose.model('BehaviorReport', new mongoose.Schema({
    teacherId: { type: String, required: true },
    teacherName: String,
    studentName: String,
    massarCode: String,
    className: String,
    date: String,
    behavior: String,
    action: String,
    createdAt: { type: Date, default: Date.now }
}));

// --- 2. المسارات (Routes) ---

// حفظ تقرير جديد
app.post('/api/teacher/behavior-reports', auth, async (req, res) => {
    try {
        const report = new BehaviorReport({ 
            ...req.body, 
            teacherId: req.user.id, 
            teacherName: req.user.username 
        });
        await report.save();
        res.json({ message: 'تم حفظ التقرير في السجل' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// جلب التقارير مع الفلترة حسب القسم
app.get('/api/teacher/behavior-reports/:className', auth, async (req, res) => {
    try {
        let query = { teacherId: req.user.id };
        if (req.params.className !== 'all') {
            query.className = req.params.className;
        }
        const reports = await BehaviorReport.find(query).sort({ createdAt: -1 });
        res.json(reports);
    } catch (err) { res.status(500).json({ error: err.message }); }
});



// 1. تعريف موديل تقارير المختص التربوي
const SpecialistReport = mongoose.model('SpecialistReport', new mongoose.Schema({
    specialistId: String,
    specialistName: String,
    studentName: String,
    massarCode: String,
    category: { type: String, enum: ['اجتماعي', 'نفسي', 'سلوكي', 'صحي'] },
    content: String,
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    createdAt: { type: Date, default: Date.now }
}));

// 2. مسارات المختص التربوي
app.get('/api/specialist/me', auth, async (req, res) => {
    const user = await User.findById(req.user.id);
    res.json({ username: user.username });
});

// جلب الملف الشامل للتلميذ (غياب + تقارير أساتذة + تقارير مختص)
app.get('/api/specialist/student-profile/:code', auth, async (req, res) => {
    try {
        const code = req.params.code;
        const student = await Student.findOne({ massarCode: code });
        if (!student) return res.status(404).json({ error: 'التلميذ غير موجود' });

        const attendance = await Attendance.find({ "absentStudents.massarCode": code });
        const behaviorReports = await BehaviorReport.find({ massarCode: code });
        const specialistHistory = await SpecialistReport.find({ massarCode: code }).sort({ createdAt: -1 });

        res.json({ student, attendance, behaviorReports, specialistHistory });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// حفظ تقرير مختص جديد
app.post('/api/specialist/reports', auth, async (req, res) => {
    try {
        const report = new SpecialistReport({
            ...req.body,
            specialistId: req.user.id,
            specialistName: req.user.username
        });
        await report.save();
        res.json({ message: 'تم حفظ التقرير بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// الكود الجديد الذي أضفته:
app.post('/api/supervisor/behavior-reports', auth, async (req, res) => {
    try {
        const reports = await BehaviorReport.find({ className: { $in: req.body.classes } }).sort({ createdAt: -1 });
        res.json(reports);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ================= مسارات الإدارة (Admin) =================
app.post('/api/admin/teachers/bulk', auth, async (req, res) => {
    try {
        for (let t of req.body.teachers) {
            const hashedPassword = bcrypt.hashSync(t.password || '123456', 10);
            await User.updateOne({ username: t.username.trim() }, { $set: { subject: t.subject, role: 'Teacher', password: hashedPassword } }, { upsert: true });
        }
        res.json({ message: 'تم الحفظ بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/admin/teachers', auth, async (req, res) => { res.json(await User.find({ role: 'Teacher' })); });
app.delete('/api/admin/teachers/:id', auth, async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: 'تم الحذف' }); });
app.put('/api/admin/teachers/:id', auth, async (req, res) => {
    try {
        const { username, password, subject } = req.body;
        let updateData = { username, subject };
        if (password && password.trim() !== '') updateData.password = bcrypt.hashSync(password, 10);
        await User.findByIdAndUpdate(req.params.id, updateData);
        res.json({ message: 'تم التحديث' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/supervisors', auth, async (req, res) => {
    try {
        const hashedPassword = bcrypt.hashSync(req.body.password || '123456', 10);
        await User.updateOne({ username: req.body.username.trim() }, { $set: { role: 'Supervisor', password: hashedPassword } }, { upsert: true });
        res.json({ message: 'تم الإنشاء' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/admin/supervisors', auth, async (req, res) => { res.json(await User.find({ role: 'Supervisor' })); });
app.delete('/api/admin/supervisors/:id', auth, async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: 'تم الحذف' }); });
app.put('/api/admin/supervisors/:id', auth, async (req, res) => {
    try {
        let updateData = { username: req.body.username };
        if (req.body.password && req.body.password.trim() !== '') updateData.password = bcrypt.hashSync(req.body.password, 10);
        await User.findByIdAndUpdate(req.params.id, updateData);
        res.json({ message: 'تم التحديث' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/users/classes', auth, async (req, res) => {
    await User.findByIdAndUpdate(req.body.userId, { assignedClasses: req.body.classes });
    res.json({ message: 'تم التحديث' });
});

app.get('/api/admin/stats', auth, async (req, res) => {
    try {
        // 1. الأعداد الأساسية
        const classesCount = (await Student.distinct('className')).length;
        const studentsCount = await Student.countDocuments();
        const teachersCount = await User.countDocuments({ role: 'Teacher' });
        const supervisorsCount = await User.countDocuments({ role: 'Supervisor' });

        // 2. تجهيز خريطة البحث عن النوع الاجتماعي لكل تلميذ
        const allStudentsData = await Student.find({}, 'massarCode sex');
        const sexLookup = {};
        allStudentsData.forEach(s => {
            sexLookup[s.massarCode] = s.sex || 'غير محدد';
        });

        // 3. جلب بيانات الغياب
        const allAttendance = await Attendance.find({});
        
        let absStats = { 
            total: 0, 
            justified: 0, 
            unjustified: 0, 
            worstClass: "---", 
            alerts: 0 
        };
        
        let teacherAbsMap = {};
        let genderMap = { 'ذكر': 0, 'أنثى': 0, 'غير محدد': 0 };
        let classMap = {};
        let studentAbsMap = {}; // تأكد من استخدام هذا الاسم دائماً

        allAttendance.forEach(record => {
            // تجميع حسب الأستاذ (عدد الغيابات التي سجلها)
            const tName = record.teacherName || "غير معروف";
            const numAbsent = record.absentStudents ? record.absentStudents.length : 0;
            teacherAbsMap[tName] = (teacherAbsMap[tName] || 0) + numAbsent;

            if (record.absentStudents && Array.isArray(record.absentStudents)) {
                record.absentStudents.forEach(student => {
                    absStats.total++;
                    
                    // النوع الاجتماعي
                    const sSex = sexLookup[student.massarCode] || 'غير محدد';
                    if (genderMap.hasOwnProperty(sSex)) genderMap[sSex]++;
                    else genderMap['غير محدد']++;

                    // التبرير
                    if (student.justified === true || student.status === 'resolved') {
                        absStats.justified++;
                    } else {
                        absStats.unjustified++;
                    }

                    // القسم الأكثر غياباً
                    if (record.className) {
                        classMap[record.className] = (classMap[record.className] || 0) + 1;
                    }

                    // حساب ساعات كل تلميذ للتنبيهات
                    if (student.massarCode) {
                        if (!studentAbsMap[student.massarCode]) {
                            studentAbsMap[student.massarCode] = { hours: 0 };
                        }
                        studentAbsMap[student.massarCode].hours += 1;
                    }
                });
            }
        });

        // 4. معالجة النتائج النهائية
        // أفضل 5 أساتذة تسجيلاً للغياب
        const topTeachers = Object.keys(teacherAbsMap)
            .map(name => ({ name, count: teacherAbsMap[name] }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);

        // أسوأ قسم
        let maxAbs = 0;
        for (let cls in classMap) {
            if (classMap[cls] > maxAbs) {
                maxAbs = classMap[cls];
                absStats.worstClass = cls;
            }
        }

        // حساب التنبيهات (FIXED: استخدام المتغير الصحيح studentAbsMap)
        absStats.alerts = Object.values(studentAbsMap).filter(s => s.hours >= 10).length;

        // 5. إرسال الاستجابة
        res.json({
            classesCount,
            studentsCount,
            teachersCount,
            supervisorsCount,
            absStats,
            genderStats: genderMap,
            topTeachers: topTeachers
        });

    } catch (err) {
        console.error("Stats Error:", err); // لكي يظهر الخطأ في الـ Terminal لديك
        res.status(500).json({ error: err.message });
    }
});
app.get('/api/admin/classes', auth, async (req, res) => { res.json((await Student.distinct('className')).sort()); });
app.get('/api/admin/students/:className', auth, async (req, res) => {
    try {
        let query = req.params.className !== 'all' ? { className: req.params.className } : {};
        
        // أضف هذا الشرط لكي لا تظهر الأسماء المارشفة في القوائم العادية
        query.isArchived = { $ne: true }; 

        if (req.query.search && req.query.search.trim() !== "") {
            query.$or = [
                { name: { $regex: req.query.search, $options: 'i' } }, 
                { massarCode: { $regex: req.query.search, $options: 'i' } }
            ];
        }
        res.json(await Student.find(query).limit(100));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ================= مسارات الأستاذ (Teacher) =================
app.get('/api/teacher/me', auth, async (req, res) => {
    const teacher = await User.findById(req.user.id);
    if (!teacher) return res.status(404).json({ error: 'حساب غير موجود' });
    res.json({ username: teacher.username, subject: teacher.subject, assignedClasses: teacher.assignedClasses || [] });
});

app.post('/api/teacher/attendance', auth, async (req, res) => {
    try {
        const { className, date, session, subject, isDouble, absentH1, absentH2, absentStudents } = req.body;
        const processStudents = (arr) => arr.map(s => ({ ...s, status: 'pending' }));

        if (isDouble) {
            let time1, time2;
            if (session.includes('08:30')) { time1 = '08:30 - 09:30'; time2 = '09:30 - 10:30'; }
            else if (session.includes('10:30')) { time1 = '10:30 - 11:30'; time2 = '11:30 - 12:30'; }
            else if (session.includes('14:30')) { time1 = '14:30 - 15:30'; time2 = '15:30 - 16:30'; }
            else if (session.includes('16:30')) { time1 = '16:30 - 17:30'; time2 = '17:30 - 18:30'; }

            await new Attendance({ teacherId: req.user.id, teacherName: req.user.username, subject, className, date, session: time1, absentStudents: processStudents(absentH1 || []) }).save();
            await new Attendance({ teacherId: req.user.id, teacherName: req.user.username, subject, className, date, session: time2, absentStudents: processStudents(absentH2 || []) }).save();
        } else {
            const studentsToSave = absentH1 || absentStudents || [];
            await new Attendance({ teacherId: req.user.id, teacherName: req.user.username, subject, className, date, session, absentStudents: processStudents(studentsToSave) }).save();
        }
        res.json({ message: 'تم تسجيل الغياب بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/teacher/attendance/:className', auth, async (req, res) => {
    try {
        res.json(await Attendance.find({ className: req.params.className, teacherId: req.user.id }));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ================= مسارات الحراسة العامة (Supervisor) =================
app.get('/api/supervisor/me', auth, async (req, res) => {
    const supervisor = await User.findById(req.user.id);
    if (!supervisor || supervisor.role !== 'Supervisor') return res.status(403).json({ error: 'غير مصرح' });
    res.json({ username: supervisor.username, assignedClasses: supervisor.assignedClasses || [] });
});

app.post('/api/supervisor/attendance', auth, async (req, res) => {
    res.json(await Attendance.find({ className: { $in: req.body.classes } }));
});

// ----------------- إدارة غياب الأساتذة -----------------
app.get('/api/supervisor/teachers', auth, async (req, res) => {
    res.json(await User.find({ role: 'Teacher' }).select('username subject'));
});

app.post('/api/supervisor/teacher-absence', auth, async (req, res) => {
    try {
        await new TeacherAbsence(req.body).save();
        res.json({ message: 'تم تسجيل غياب الأستاذ بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/supervisor/teacher-absence', auth, async (req, res) => {
    res.json(await TeacherAbsence.find().sort({ date: -1 }));
});

// مسار حذف غياب الأستاذ (تمت إضافته)
app.delete('/api/supervisor/teacher-absence/:id', auth, async (req, res) => {
    try {
        await TeacherAbsence.findByIdAndDelete(req.params.id);
        res.json({ message: 'تم الحذف بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
// --------------------------------------------------------

const Ticket = mongoose.model('Ticket', new mongoose.Schema({
    ticketId: { type: String, unique: true }, massarCode: { type: String, required: true }, studentName: String, className: String, supervisorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, issuedAt: { type: Date, default: Date.now }
}));

app.post('/api/supervisor/issue-ticket', auth, async (req, res) => {
    try {
        const { massarCode, studentName, className } = req.body;
        const generatedId = `TKT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
        
        await new Ticket({ ticketId: generatedId, massarCode, studentName, className, supervisorId: req.user.id }).save();
        await Attendance.updateMany({ className, "absentStudents.massarCode": massarCode }, { $set: { "absentStudents.$.status": "resolved" } });
        res.json({ message: 'تم الحفظ', ticketId: generatedId });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// حفظ أو تحديث معلومات المؤسسة
// السيرفر سيتعامل مع الكائن (Object) القادم ويخزنه كما هو
app.post('/api/admin/settings/school', auth, async (req, res) => {
    try {
        // req.body سيحتوي على { ministry, academy, direction, name }
        await Setting.updateOne(
            { key: 'school_info' },
            { $set: { value: req.body } },
            { upsert: true }
        );
        res.json({ message: 'Saved' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// =======================================================
// مسار جديد: جلب جميع تلاميذ قسم معين (لإظهارهم في التقرير الأسبوعي)
// =======================================================
app.get('/api/supervisor/students', auth, async (req, res) => {
    try {
        const className = req.query.className;
        
        if (!className) {
            return res.status(400).json({ error: 'الرجاء تحديد القسم' });
        }

        // البحث في قاعدة البيانات عن جميع التلاميذ الذين يدرسون في هذا القسم
        // نستخدم .select() لجلب مسار والاسم فقط لتخفيف حجم البيانات
        const students = await Student.find({ className: className })
                                      .select('massarCode name className sex')
                                      .sort({ name: 1 }); // ترتيب أبجدي

        res.json(students);
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});
// تبرير الغياب
app.post('/api/supervisor/justify', auth, async (req, res) => {
    try {
        const { recordId, massarCode, reason } = req.body;
        await Attendance.updateOne(
            { _id: recordId, "absentStudents.massarCode": massarCode },
            { $set: { "absentStudents.$.justified": true, "absentStudents.$.justificationNote": reason } }
        );
        res.json({ message: 'تم تبرير الغياب بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// جلب معلومات المؤسسة
app.get('/api/admin/settings/school', auth, async (req, res) => {
    const settings = await Setting.findOne({ key: 'school_info' });
    res.json(settings ? settings.value : {});
});

app.get('/api/admin/students/all', auth, async (req, res) => {
    try {
        // نختار الحقول المهمة فقط للتصدير
        const students = await Student.find({}).select('name massarCode className parentPin -_id');
        res.json(students);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/admin/system/clear-all', auth, async (req, res) => {
    if (req.user.role !== 'Admin') return res.status(403).json({ error: 'غير مصرح لك' });

    try {
        // حذف جميع الوثائق من المجموعات المختارة
        await Student.deleteMany({});
        await Attendance.deleteMany({});
        await TeacherAbsence.deleteMany({});
        await Ticket.deleteMany({});
        
        // حذف المستخدمين باستثناء الأدمن الحالي
        await User.deleteMany({ role: { $ne: 'Admin' } });

        res.json({ message: 'تم مسح النظام بنجاح' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// إضافة مكتبة axios في أعلى الملف إذا لم تكن موجودة
const axios = require('axios');

app.get('/api/admin/ai-analytics', auth, async (req, res) => {
    try {
        // 1. جلب البيانات (تأكد من أن الموديل هو BehaviorReport كما في كود التعديل الأخير)
        // قمت برفع الـ limit لـ 50 للحصول على عينة كافية للتحليل
        const reports = await mongoose.model('BehaviorReport').find().sort({ date: -1 }).limit(50);

        if (!reports || reports.length === 0) {
            return res.json({ analysis: "نعتذر، لا توجد تقارير سلوكية مسجلة حالياً في قاعدة البيانات لإجراء التحليل." });
        }

        const reportsSummary = reports.map(r => 
            `- القسم: ${r.className} | الحالة: ${r.behavior} | الإجراء المتخذ: ${r.action || 'قيد المعالجة'}`
        ).join('\n');

        // 2. الاتصال بـ Groq API مع إعدادات الضبط الصارم
        const aiResponse = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
            model: "openai/gpt-oss-120b",
messages: [
                {
                    role: "system",
                    content: `أنت محلل بيانات تربوي صارم. 
                    قواعد العمل النهائية:
                    1. التقرير يجب أن يكون في شكل "نقاط تركيز" (Bullet Points) فقط.
                    2. ممنوع استخدام المقدمات الأدبية أو الجمل الترحيبية.
                    3. إذا كانت البيانات غير كافية لاستخراج 3 ظواهر، اذكر الموجود فقط ولا تخترع شيئاً.
                    4. استخدم لغة إدارية جافة ودقيقة (مثال: "تم رصد تكرار..." بدل "يلاحظ ببالغ القلق...").
                    5. الحد الأقصى للتقرير 150 كلمة.`
                },
                {
                    role: "user",
                    content: `المعطيات: 
                    ${reportsSummary}

                    المطلوب (بإيجاز شديد):
                    1. تصنيف أهم الظواهر المرصودة.
                    2. المسببات المستنتجة من البيانات.
                    3. 3 حلول إجرائية ميدانية.
                    4. توصية للمجلس التربوي.`
                }
            ],
            temperature: 0.1, // لضمان الواقعية وعدم التخيل
            max_tokens: 1500,  // لضمان الاختصار
        }, {
            headers: {
                'Authorization': 'Bearer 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',
                'Content-Type': 'application/json'
            }
        });

        res.json({ analysis: aiResponse.data.choices[0].message.content });

    } catch (err) {
        console.error("AI Error:", err.message);
        res.status(500).json({ error: "تعذر استكمال التحليل الذكي حالياً، يرجى التحقق من الخادم." });
    }
});

app.get('/api/admin/student-ai-report/:massarCode', auth, async (req, res) => {
    try {
        const code = req.params.massarCode.toUpperCase();
        const Attendance = mongoose.model('Attendance');
        const Student = mongoose.model('Student');
        const Behavior = mongoose.model('BehaviorReport');

        // 1. البحث عن بيانات التلميذ
        const student = await Student.findOne({ massarCode: code });
        if (!student) return res.status(404).json({ error: "التلميذ غير موجود" });

        // 2. جلب سجلات الغياب التي يتواجد فيها التلميذ
        const attendanceRecords = await Attendance.find({ 
            "absentStudents.massarCode": code 
        }).sort({ date: -1 });

        // استخراج الحالة الدقيقة لكل غياب (مع مراعاة التبرير اليدوي)
const studentAbsences = attendanceRecords.map(rec => {
    const entry = rec.absentStudents.find(s => s.massarCode === code);
    const isJustified = entry.justified === true || entry.status === 'O';
    
    // تصحيح الخطأ: تحويل القيمة إلى كائن Date أولاً
    let formattedDate = "تاريخ غير محدد";
    if (rec.date) {
        const dateObj = new Date(rec.date);
        // التأكد من أن التحويل تم بنجاح (ليس Invalid Date)
        formattedDate = !isNaN(dateObj) ? dateObj.toISOString().split('T')[0] : "تاريخ غير صالح";
    }

    return {
        date: formattedDate,
        subject: rec.subject || 'مادة غير محددة',
        statusLabel: isJustified ? 'مبرر' : 'غير مبرر',
        note: entry.justificationNote || ''
    };
});

        // 3. جلب ملاحظات السلوك
        const behaviors = await Behavior.find({ massarCode: code });

        // بناء سياق بيانات دقيق وواقعي (Context)
        const totalAbsences = studentAbsences.length;
        const justifiedCount = studentAbsences.filter(a => a.statusLabel === 'مبرر').length;
        const unjustifiedCount = totalAbsences - justifiedCount;

        const context = `
            الملف: ${student.name} (${student.className})
            إحصائيات الغياب: إجمالي الحصص (${totalAbsences}) | منها (${justifiedCount}) مبررة و (${unjustifiedCount}) غير مبررة.
            السجل التفصيلي للغياب:
            ${studentAbsences.map(a => `- ${a.date} | ${a.subject}: ${a.statusLabel} ${a.note ? '[' + a.note + ']' : ''}`).join('\n')}
            سجل السلوك: ${behaviors.length > 0 ? behaviors.map(b => b.behavior).join(' / ') : 'لا توجد ملاحظات سلوكية.'}
        `;

        const aiResponse = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
            model: "openai/gpt-oss-120b",
            messages: [
{
            role: "system",
            content: `أنت محلل بيانات تربوي صارم. وظيفتك تقديم تقرير "موجز" و"واقعي".
            قواعد العمل:
            1. ممنوع اختراع أي واقعة (مادة، سلوك، تاريخ) غير موجودة في البيانات المرسلة.
            2. إذا كان سجل الغياب فارغاً، قل "لا توجد غيابات" ولا تحاول التوقع.
            3. استخدم لغة النقاط (Bullet Points) ليكون التقرير قابلاً للقراءة السريعة.
            4. اجعل التقرير لا يتجاوز 150 كلمة.`
        },                {
            role: "user",
            content: `حلل بيانات التلميذ التالية بدقة:
            - المعطيات: ${context}
            - المطلوب: 
              1. ملخص الحالة السلوكية.
              2. رصد المواد التي يتكرر فيها الغياب (إن وجدت).
              3. توصية إدارية واحدة فقط.`
        }
            ],
            temperature: 0.1,
            max_tokens: 400   // تحديد طول الإجابة لضمان عدم الإطالة
        }, {
            headers: { 'Authorization': 'Bearer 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' }
        });

        res.json({
            analysis: aiResponse.data.choices[0].message.content,
            student: student,
            absencesCount: studentAbsences.length
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// Admin Account
(async () => {
    if (!await User.findOne({ username: 'admin' })) {
        await new User({ username: 'admin', password: bcrypt.hashSync('admin123', 10), role: 'Admin' }).save();
    }
})();

app.listen(3000, '0.0.0.0', () => console.log('Server running on port 3000'));