# 🎓 MadrassaBridge - نظام إدارة الغياب والحضور الرقمي

**MadrassaBridge** is a comprehensive school attendance management system designed to streamline absence tracking, permit issuance, teacher absence management, and behavioral reporting for schools. Built with modern web technologies, it supports multilingual interface (Arabic, French, English) and provides administrative tools for educational institutions.

## 🌟 Key Features

### 👥 Student Attendance Management
- **Real-time Absence Tracking** - Teachers record student absences per session
- **Daily Absence Records** - View all absent students with search and filter capabilities
- **Absence Justification** - Supervisors can approve or reject absence justifications with notes
- **Entry Permit Issuance** - Generate and print individual or batch entry permits for late/absent students
- **Resolved Status Management** - Mark absences as resolved to manage records lifecycle

### 📋 Teacher Absence Management
- **Daily Teacher Absence Recording** - Register teacher absences with duration and reason
- **Absence Types Support**:
  - Hourly absences
  - Full-day absences
  - Medical leave
  - Birth leave
  - Training courses
  - Other approved leave types
- **Detailed Reason Tracking** - Support for additional context (e.g., training topic, leave type)
- **Print Absence Certificates** - Generate official documents for teacher absences
- **Absence History** - Complete log of all teacher absences

### 🚨 Behavioral Reports
- **Student Behavior Documentation** - Teachers submit detailed behavior reports for incidents
- **Report Management** - Supervisors review and forward reports to administration
- **Print Official Reports** - Generate formal documents with official header and signatures
- **Report Tracking** - Track status and follow-up actions

### 📊 Advanced Statistics & Analytics
- **Absence Statistics Dashboard**:
  - Total absences by hour
  - Justified vs. unjustified breakdown
  - Absence distribution by teacher
  - Absence distribution by date
  - Gender-based absence analytics (male/female)
- **Student Risk Alerts** - Identify students with high unjustified absence rates (10+ hours, 20+ hours, 30+ hours)
- **Absence Streak Detection** - Alert system for consecutive or recurring absences within 3-day windows
- **Worst Performing Class Identification** - Track which class has highest absence rate

### 🖨️ Reports & Documents
- **Weekly Absence Report** - Grid-based weekly summary for each class
  - 8-hour slots per day (Monday-Saturday)
  - Student-by-date matrix
  - Absence status indicators (X for unjustified, O for justified)
  - Teacher and subject annotations
  - Official school header with signatures
- **Annual Absence Grid** - Monthly attendance sheet showing AM/PM periods by day
- **Student Attendance Bulletin** - Comprehensive attendance record with:
  - Date, time, subject, and justification status
  - Total, justified, and unjustified hour counts
  - Official stamps and signatures
- **Teacher Absence Log** - Complete teacher absence records with print option
- **Behavior Report Printing** - Official documents with formal structure

### 🎫 Permit & Ticket System
- **Individual Entry Permits** - Print entry pass for single student
- **Batch Permit Printing** - Select and print multiple permits simultaneously
- **Official Header** - All permits include school official information
- **Compact Format** - 90mm × 60mm sized tickets designed for easy printing and distribution

### 🔍 Advanced Filtering & Search
- **Student Search** - Find students by name or Massar code
- **Class-based Filtering** - View and manage by class
- **History Search** - Search historical records by student name or ID
- **Date Range Filtering** - Filter absences by date for analysis

### 🗓️ Weekly Reports
- **Interactive Date Selection** - Choose any week to generate reports
- **Class Selection** - Select specific class for report generation
- **Complete Student Lists** - Shows all registered students in class, even if no absences
- **Time Slot Analysis** - 8 hourly slots per day with teacher and subject info
- **Official Format** - Printable with school header, dates, and signature areas

### 🌍 Multilingual Support
- **Arabic (عربية)** - Full RTL support with official Arabic documentation
- **French (Français)** - Complete interface translation
- **English** - Full English interface
- **Dynamic Language Switching** - Change language on the fly, persisted in local storage

### 🔐 Role-Based Access
- **Supervisor/Administrator Role** - Full access to all features
- **Token-Based Authentication** - Secure access with JWT tokens
- **Session Management** - Automatic logout on unauthorized access
- **User-Specific Data** - View only assigned classes and related records

### 🎨 User Interface
- **Modern Dashboard** - Clean, intuitive interface with responsive design
- **Tabbed Navigation** - Easy switching between sections:
  - ⚠️ Student Absences
  - 👨‍🏫 Teacher Absences
  - 📊 Statistics
  - 📚 Records & Attendance
  - 🖨️ Reports
- **Real-time DateTime Display** - Live clock showing current date and time in Arabic format
- **Toast Notifications** - Animated success/error messages
- **Modal Dialogs** - Detailed absence information with inline justification
- **Color-Coded Status Indicators**:
  - Red backgrounds for high-risk situations
  - Green for justified/completed
  - Blue for active records
- **Smooth Transitions** - Animated UI elements for better user experience

### 💾 Data Management
- **School Information** - Store and display school/academy details
- **Academic Year Tracking** - Automatic calculation based on current month (September-June)
- **Month References** - Full Islamic calendar months for academic year
- **Gender-based Analytics** - Track and display male/female absence patterns
- **Persistent Data** - All records stored securely on backend

### 📱 Responsive Design
- **Mobile-Friendly** - Adapts to different screen sizes
- **Desktop Optimized** - Full-featured on larger displays
- **Print-Optimized** - Special CSS for printing documents
- **Cross-browser Compatible** - Works on Chrome, Firefox, Safari, Edge

### 🖨️ Printing Capabilities
- **Multiple Print Modes**:
  - Ticket printing (compact grid layout)
  - Weekly report printing (landscape A4)
  - Student grid printing (annual absence sheet)
  - Bulletin printing (attendance record)
  - Behavior report printing
- **Official Headers** - School information and official formatting
- **Signature Areas** - Built-in spaces for authorized signatures
- **Date Stamps** - Automatic date/time on documents

## 🛠️ Tech Stack

### Frontend
- **HTML5** - Semantic markup and structure (33.3%)
- **CSS3** - Modern styling with Tailwind CSS integration (20.8%)
- **Vanilla JavaScript** - No framework dependencies, pure JS (45.9%)

### Features
- **LocalStorage** - Client-side persistence for preferences
- **Fetch API** - RESTful API communication
- **RTL Support** - Bidirectional text for Arabic interface
- **Print API** - Native browser printing functionality

## 📁 Project Structure

```
Students-Management-System/
├── index.html              # Main landing page with intro
├── login.html              # Authentication page
├── output.css              # Tailwind CSS compiled styles
├── style.css               # Custom print and component styles
├── script.js               # Main application logic (1200+ lines)
├── README.md               # This file
└── [Other assets]          # Images, fonts, icons
```

## 🚀 Getting Started

### Prerequisites
- Modern web browser (Chrome, Firefox, Safari, Edge recommended)
- Internet connection (for API calls to backend)
- Backend API server running (see configuration below)
- No additional software installation required

### Installation

1. **Clone the Repository**
```bash
git clone https://github.com/AHDMarwan/Students-Management-System.git
cd Students-Management-System
```

2. **Open in Browser**
   - Simply open `index.html` in your web browser
   - Or use a local development server:

```bash
# Python 3
python -m http.server 8000

# Python 2
python -m SimpleHTTPServer 8000

# Node.js (if you have http-server installed)
npx http-server
```

3. **Navigate to Application**
```
http://localhost:8000
```

4. **Login**
   - Enter your supervisor/administrator credentials
   - Token will be stored in localStorage automatically

### Configuration

The application connects to a backend API. Key API endpoints used:

```javascript
GET    /api/admin/settings/school           // Fetch school info
GET    /api/supervisor/me                   // Current user info
POST   /api/supervisor/attendance           // Fetch attendance records
GET    /api/supervisor/students             // Get class students
GET    /api/supervisor/teachers             // Get teachers list
POST   /api/supervisor/justify              // Justify absence
POST   /api/supervisor/issue-ticket         // Issue entry permit
POST   /api/supervisor/teacher-absence      // Record teacher absence
DELETE /api/supervisor/teacher-absence/:id  // Delete teacher absence
GET    /api/supervisor/teacher-absence      // Get teacher absence log
POST   /api/supervisor/behavior-reports     // Get behavior reports
GET    /api/supervisor/behavior-reports     // Fetch reports list
```

## 📖 Usage Guide

### Daily Absence Management

1. **View Absent Students**
   - Go to "⚠️ Student Absences" tab
   - Search for students by name or use class filter
   - View absence count and justification status

2. **Review Absence Details**
   - Click "🔍 Details" button to see all sessions
   - Check dates, times, subjects, and justification status
   - Add justification if needed

3. **Issue Entry Permits**
   - Select students using checkboxes
   - Click "🖨️ Print Selected Tickets" or print individual ticket
   - Permits automatically print in compact grid format
   - Distribution to students immediately

4. **Justify Absences**
   - Open details modal for a student
   - Click "تبرير" (Justify) on unjustified absence
   - Enter justification reason
   - Save and system marks as justified

### Teacher Absence Recording

1. **Record Teacher Absence**
   - Go to "👨‍🏫 Teacher Absences" tab
   - Select teacher from dropdown
   - Choose absence type (hourly or full day)
   - Enter date and duration
   - Select reason (medical, leave, training, etc.)
   - Add extra details if required

2. **Print Teacher Certificates**
   - Click "🖨️" icon to print absence certificate
   - Official document generated with all details

3. **Delete Records**
   - Click "🗑️" icon to remove incorrect entries
   - System will ask for confirmation

### View Analytics & Statistics

1. **Dashboard Stats**
   - Total absences summary
   - Justified vs. unjustified breakdown
   - Worst performing class
   - Risk alerts

2. **Gender Distribution**
   - Visual progress bars showing male/female absences
   - Percentage breakdown

3. **Risk Alerts**
   - Students with 10+ hours, 20+ hours, 30+ hours unjustified absences
   - Absence streak detection (3+ absences within 10 days)
   - Sorted by recency and severity

4. **Charts**
   - Top teachers by absences
   - Top dates with most absences

### Generate Reports

1. **Weekly Absence Report**
   - Select class and week date
   - Choose Monday from desired week
   - System auto-calculates Mon-Sat
   - Generates grid with 8 hourly slots
   - Shows X (unjustified) or O (justified)
   - Print with official header

2. **Annual Absence Grid**
   - Shows all school months (September-July)
   - AM/PM periods for each day
   - Visual representation of yearly pattern
   - Use for attendance analysis

3. **Attendance Bulletin**
   - Individual student record
   - Lists all absences with dates/times/subjects
   - Shows justification status
   - Includes summary statistics
   - Official school stamp area

4. **Behavior Reports**
   - View all submitted behavior incidents
   - Search by student or teacher
   - Print formal incident reports
   - Track follow-up actions

## 🎯 Key Functionalities Explained

### Real-time Data Loading
- On application startup, all attendance data is fetched
- Automatically builds gender map from student database
- Renders all dashboards with live data
- Updates synchronize with backend

### Print Modes
The application has specialized print modes:

```javascript
print-mode-ticket      // Compact 90mm × 60mm permits
print-mode-grid        // Annual absence sheets (A4 landscape)
print-mode-bulletin    // Attendance bulletins (A4 portrait)
print-mode-weekly      // Weekly reports (A4 landscape)
print-mode-report      // Behavior reports (A4 portrait)
```

### Data Persistence
- Token stored in localStorage
- Language preference saved
- Form states during session
- All data queried fresh from backend

### Gender Tracking
- Automatic gender detection from student records
- Used for statistical analysis
- Percentage calculations for dashboard
- Supports شبكة النوع visualization

## 🔒 Security Features

- **JWT Authentication** - Token-based API access
- **Authorization Checks** - User role verification
- **Session Management** - Automatic logout on 401 errors
- **XSS Protection** - Proper HTML escaping
- **CSRF Prevention** - Backend-managed tokens

## 🌐 Browser Support

| Browser | Status |
|---------|--------|
| Chrome | ✅ Fully Supported |
| Firefox | ✅ Fully Supported |
| Safari | ✅ Fully Supported |
| Edge | ✅ Fully Supported |
| IE 11 | ❌ Not Supported |

## 📝 API Integration

The system expects a REST API backend with the following structure:

```javascript
// Authentication
Headers: {
  'Authorization': 'Bearer {token}',
  'Content-Type': 'application/json'
}

// Common Response Format
{
  success: boolean,
  message: string,
  data: { /* ... */ }
}
```

## 🎨 Customization

### Change Color Scheme
Edit `style.css` and update Tailwind color classes:
- Primary: `indigo-*` → change to your brand color
- Success: `green-*`
- Error: `red-*`
- Warning: `orange-*`

### Add New Languages
Update `translations` object in `script.js`:
```javascript
const translations = {
    newLang: {
        daily: "Your Translation",
        // ... more keys
    }
};
```

### Modify Report Templates
Edit `getOfficialHeaderHTML()` and print functions in `script.js` to match your school's official format.

## 🐛 Troubleshooting

### Not Displaying Data
- Check browser console for API errors
- Verify backend server is running
- Ensure token is valid in localStorage
- Check network tab for failed requests

### Printing Issues
- Ensure browser print settings are correct
- Check page orientation (Portrait vs Landscape)
- Disable headers/footers in print settings
- Verify CSS print media queries are applied

### Login Not Working
- Clear localStorage: `localStorage.clear()`
- Check API endpoint configuration
- Verify credentials with backend
- Check browser console for errors

## 📚 Educational Features

### Intended Users
- **School Administrators** - Full system access
- **Supervisors** - Class-specific management
- **Teachers** - View capabilities
- **Parents** - PIN-based access for child records (via PIN system)

### Academic Year Handling
- Automatic calculation based on current date
- September-June academic year structure
- Supports Islamic month names for official documents

### Official Documentation
- All documents include official school header
- Kingdom of Morocco Ministry branding
- Regional academy information
- Signature and seal areas
- Professional formatting

## 🔄 Recent Updates

### Version 2.0.1
- Admin and Teacher editions
- Multi-language support (Arabic, French, English)
- Real-time statistics dashboard
- Absence streak detection
- Gender-based analytics
- Comprehensive report generation
- Behavior incident tracking
- Teacher absence management
- Batch permit printing

## 📞 Support & Contact

For issues, feature requests, or contributions:
- **Repository**: https://github.com/AHDMarwan/Students-Management-System
- **Issues**: Report bugs on GitHub Issues
- **Author**: AHDMarwan

## 📄 License

This project is open source and available under the MIT License. Feel free to use, modify, and distribute this system.

## 🙏 Acknowledgments

Built for educational institutions to streamline absence management and improve administrative efficiency.

---

## 📊 System Statistics

- **Total Code Lines**: 2000+
- **API Endpoints**: 10+
- **Supported Languages**: 3
- **Report Types**: 5
- **Absence Reasons**: 8+
- **Data Fields Tracked**: 30+

## ⚡ Performance

- **Page Load Time**: < 2 seconds (with backend)
- **Real-time Updates**: Live data refresh
- **Batch Print Performance**: 50+ permits per batch
- **Search Speed**: Instant filtering
- **Mobile Responsiveness**: Optimized for all devices

---

**Last Updated**: July 2026 | **Version**: 2.0.1

**Happy managing! 🎓** Enjoy a more organized and efficient school management experience with MadrassaBridge.
