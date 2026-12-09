// English text for CLASSES, same order as catalog.server.ts (Indonesian).
// A test checks the shapes match; keep both files in step when editing.

type Points = [string, string, string];
type ChapterEn = [title: string, body: string, points: Points];

export const CLASSES_EN: Record<
  string,
  { title: string; chapters: ChapterEn[] }
> = {
  "cv-yang-dibaca-recruiter": {
    title: "A CV recruiters actually read",
    chapters: [
      [
        "Why CVs get rejected",
        "Recruiters usually look at a CV for only a few seconds. A CV that is long, messy or not suited to the job is set aside before anyone reads it.",
        [
          "Recruiters scan, they don't read",
          "Layout makes the first impression",
          "A generic CV loses to a tailored one",
        ],
      ],
      [
        "A tidy CV structure",
        "A clear order helps recruiters find what matters. Start with your details, then a summary, experience, education and skills.",
        [
          "Use one easy-to-read column",
          "Keep section headings consistent",
          "Aim for one to two pages",
        ],
      ],
      [
        "Writing a profile summary",
        "A profile summary is two or three sentences at the top of your CV. Say who you are, your main skills and the role you want.",
        [
          "Three sentences at most",
          "Name the role you want",
          "Avoid clichés like hard worker",
        ],
      ],
      [
        "Work experience",
        "List your experience starting with the most recent. For each role, highlight results, not just a list of daily tasks.",
        [
          "Start each point with a verb",
          "Include numbers when you can",
          "Internships and organisations count too",
        ],
      ],
      [
        "Education and certificates",
        "Include your level, major, school and graduation year. Certificates that fit the job add value, especially for new graduates.",
        [
          "Only include your GPA if it is good",
          "Pick relevant certificates",
          "Include the year each was issued",
        ],
      ],
      [
        "Writing your skills",
        "Separate technical skills from general ones. Only list skills you can prove in an interview.",
        [
          "Use terms from the job ad",
          "Include your level",
          "Don't list skills you haven't mastered",
        ],
      ],
      [
        "Tailoring your CV to each job",
        "Read the job description and mark the important keywords. Adjust your summary and the order of your experience so those keywords stand out.",
        [
          "One job, one CV version",
          "Take keywords from the requirements",
          "Save CV versions so they are easy to track",
        ],
      ],
      [
        "Final check before sending",
        "Before sending, check spelling, date formats and contact details. Ask a friend to read your CV to catch mistakes you missed.",
        [
          "Check your phone number and email",
          "Save it as a PDF",
          "Give the file a clear name",
        ],
      ],
    ],
  },
  "surat-lamaran": {
    title: "A short, strong cover letter",
    chapters: [
      [
        "What a cover letter is for",
        "A cover letter explains why you are applying and why you fit. It adds to your CV rather than repeating it.",
        [
          "Focus on your reasons and fit",
          "Don't copy your CV",
          "One page is enough",
        ],
      ],
      [
        "An engaging opening",
        "Your first sentence should name the role and one thing that makes you stand out.",
        [
          "Name the role specifically",
          "Avoid openings that are too general",
          "Show the right amount of enthusiasm",
        ],
      ],
      [
        "Relevant content",
        "Pick two or three experiences that best match what the job needs. Briefly explain what you did and the result.",
        [
          "Link your experience to the job",
          "Include real examples",
          "Short paragraphs are easier to read",
        ],
      ],
      [
        "Knowing the company",
        "Show that you know a little about the company, such as its products or the values it holds.",
        [
          "Do quick research before writing",
          "Mention one specific thing",
          "Don't overdo the praise",
        ],
      ],
      [
        "Closing and next step",
        "End by saying thank you and that you are available for an interview. Include contact details that are easy to use.",
        [
          "Say thank you",
          "Say you are available to interview",
          "Include your contact details",
        ],
      ],
      [
        "Common mistakes",
        "A letter that is too long, has the wrong company name or is full of typos leaves a bad impression.",
        ["Check the company name", "Watch the length", "Reread before sending"],
      ],
    ],
  },
  "profil-linkedin": {
    title: "A LinkedIn profile recruiters notice",
    chapters: [
      [
        "Photo and headline",
        "A clear photo and a specific headline make your profile easy to recognise. Your headline should name your role and main skills.",
        [
          "A face photo on a plain background",
          "A headline is more than a job title",
          "Use keywords from your field",
        ],
      ],
      [
        "The About section",
        "The About section is a short story of your career. Write in a warm but professional tone.",
        [
          "Three to five sentences",
          "Mention your career interests",
          "End with how to reach you",
        ],
      ],
      [
        "Experience and achievements",
        "Fill in your experience as in your CV, with points about what you achieved. Attach examples of your work if you have them.",
        [
          "Stay consistent with your CV",
          "Add links to your work",
          "Update it regularly",
        ],
      ],
      [
        "Skills and recommendations",
        "Pick your most relevant skills and ask a manager or colleague for a recommendation.",
        [
          "Choose your main skills",
          "Ask for specific recommendations",
          "Recommend others in return",
        ],
      ],
      [
        "Building your network",
        "Connect with colleagues, alumni and people in fields that interest you. Send a short introduction when you connect.",
        [
          "Start with people you know",
          "Add a message when connecting",
          "Keep your network relevant",
        ],
      ],
      [
        "Being active, politely",
        "Commenting on and sharing useful posts makes your profile more visible.",
        [
          "Share what you learn",
          "Comment politely",
          "Consistency matters more than frequency",
        ],
      ],
      [
        "Open to work",
        "The Open to work feature tells recruiters you are looking for a job. Set the roles and locations you want.",
        [
          "Fill in the roles you want",
          "Set location and work type",
          "Choose who can see it",
        ],
      ],
    ],
  },
  "wawancara-pertama": {
    title: "Your first job interview, step by step",
    chapters: [
      [
        "Researching the company",
        "Learn about the company's products, services and recent news. This helps you answer and ask questions well.",
        [
          "Read the company's official site",
          "Look for recent news",
          "Understand the role you applied for",
        ],
      ],
      [
        "Common questions",
        "Most interviews ask similar things, such as why you applied and what your strengths are. Prepare a short answer for each.",
        [
          "Practise your answers out loud",
          "Answers of one to two minutes",
          "Prepare real examples",
        ],
      ],
      [
        "The STAR method",
        "STAR means answering in the order situation, task, action and result. It makes your story clear and measurable.",
        [
          "Keep situation and task brief",
          "Focus on what you did",
          "End with the result",
        ],
      ],
      [
        "Tell me about yourself",
        "Answer briefly: your background, relevant experience and why this role interests you.",
        ["Not your full life story", "Link it to the role", "About one minute"],
      ],
      [
        "Strengths and weaknesses",
        "Name strengths that fit the role, with examples. For weaknesses, pick a real one and explain how you are improving it.",
        [
          "Back strengths with proof",
          "Be honest about weaknesses",
          "Show how you are improving",
        ],
      ],
      [
        "Appearance and being on time",
        "Arrive early and dress to suit the company's culture. These small steps show you are serious.",
        [
          "Arrive ten minutes early",
          "Dress neatly and suitably",
          "Bring a copy of your CV",
        ],
      ],
      [
        "Body language",
        "Eye contact, an upright posture and a friendly smile help you look confident.",
        ["Keep eye contact", "Sit up straight", "Avoid fidgeting"],
      ],
      [
        "Answering hard questions",
        "If you don't know the answer, say so honestly and explain how you would find out.",
        [
          "Stay calm and pause",
          "Be honest if you don't know",
          "Show how you think",
        ],
      ],
      [
        "Questions for the interviewer",
        "Prepare two or three questions about the job or the team. This shows genuine interest.",
        [
          "Ask about the team",
          "Ask about the role's challenges",
          "Don't ask about salary too early",
        ],
      ],
      [
        "Following up after the interview",
        "Send a short thank-you message within a day of the interview. Mention one thing you remember from the conversation.",
        [
          "Send it within 24 hours",
          "Keep it short and polite",
          "Confirm your interest",
        ],
      ],
    ],
  },
  "wawancara-online": {
    title: "Online interviews without the nerves",
    chapters: [
      [
        "Setting up your device",
        "Test your camera, microphone and video app the day before. Make sure the battery is full and the app is up to date.",
        [
          "Test your device early",
          "Update the app",
          "Have a backup device ready",
        ],
      ],
      [
        "Internet connection",
        "A stable connection is essential. Have backup mobile data ready in case your home network fails.",
        [
          "Check your internet speed",
          "Have a backup hotspot",
          "Close apps you don't need",
        ],
      ],
      [
        "Background and lighting",
        "Choose a quiet spot with a tidy background. Light should come from in front of you, not behind.",
        [
          "A plain, tidy background",
          "Light from the front",
          "Camera at eye level",
        ],
      ],
      [
        "Speaking on camera",
        "Look at the camera when you speak so it feels like eye contact. Speak a little more slowly than usual.",
        [
          "Look at the camera",
          "Speak clearly and slowly",
          "Pause when taking turns to speak",
        ],
      ],
      [
        "When something goes wrong",
        "If the connection drops or there is noise, stay calm and let the interviewer know.",
        [
          "Stay calm",
          "Let them know politely",
          "Have a backup phone number ready",
        ],
      ],
      [
        "Ending an online interview",
        "Say thank you, ask about the next steps and wait for the interviewer to end the call.",
        [
          "Say thank you",
          "Ask about the next steps",
          "Don't leave the call first",
        ],
      ],
    ],
  },
  "negosiasi-gaji": {
    title: "Salary negotiation for beginners",
    chapters: [
      [
        "Researching salary ranges",
        "Find out the salary range for the same role in the same city. This is the basis of your negotiation.",
        [
          "Compare several sources",
          "Consider the city and experience",
          "Note a range, not a single number",
        ],
      ],
      [
        "Setting your numbers",
        "Decide your ideal figure and the lowest you can accept before the negotiation starts.",
        [
          "Set your ideal figure",
          "Set your minimum",
          "Work out your monthly needs",
        ],
      ],
      [
        "When to talk about salary",
        "Let the company raise the topic of salary. If asked early, give a reasonable range.",
        ["Wait for the right moment", "Give a range", "Stay flexible"],
      ],
      [
        "Responding to an offer",
        "Thank them for the offer and ask for time to think it over if you need it.",
        [
          "Don't turn it down straight away",
          "Ask for time if needed",
          "Ask about the benefits in detail",
        ],
      ],
      [
        "More than just salary",
        "Benefits, working hours and chances to learn can be negotiated too.",
        [
          "Consider the benefits",
          "Ask about training",
          "Consider flexible working",
        ],
      ],
      [
        "Keeping a good relationship",
        "A polite negotiation doesn't harm the relationship. Whatever the outcome, end on a positive note.",
        ["Stay polite", "Focus on your value", "End on a positive note"],
      ],
    ],
  },
  "excel-kantor": {
    title: "Excel for everyday office work",
    chapters: [
      [
        "Getting to know the interface",
        "Learn about cells, rows, columns and worksheets. Also learn the ribbon, where every command lives.",
        [
          "A cell is where a row meets a column",
          "One file can hold many sheets",
          "The ribbon holds every command",
        ],
      ],
      [
        "Entering and formatting data",
        "Enter data neatly and use the right format, such as dates, numbers and currency.",
        [
          "One type of data per column",
          "Use a consistent date format",
          "Use currency format for rupiah amounts",
        ],
      ],
      [
        "Basic formulas",
        "Every formula starts with an equals sign. Use cell references so results update when the data changes.",
        [
          "Formulas start with an equals sign",
          "Use cell references",
          "Check results with a small example",
        ],
      ],
      [
        "SUM, AVERAGE and COUNT",
        "These functions are used most often to add up, average and count data.",
        [
          "SUM to add up",
          "AVERAGE for the mean",
          "COUNT to count cells with numbers",
        ],
      ],
      [
        "The IF function",
        "IF gives different results based on a condition, for example marking whether a target was met.",
        [
          "Format: IF(condition; true; false)",
          "Can be combined with AND and OR",
          "Test it with a few examples",
        ],
      ],
      [
        "VLOOKUP and XLOOKUP",
        "Lookup functions take data from another table using a shared key.",
        [
          "The key must be unique",
          "XLOOKUP is more flexible",
          "Handle data that isn't found",
        ],
      ],
      [
        "Sort and filter",
        "Sort and filter data to find information quickly without changing the table.",
        [
          "Select the whole table before sorting",
          "Filter to see part of the data",
          "Clear filters when you're done",
        ],
      ],
      [
        "Format as table",
        "Turning a range into a table makes formulas, filters and formatting easier to manage.",
        [
          "Tables expand automatically",
          "Headers stay visible",
          "Table names make formulas easier",
        ],
      ],
      [
        "Pivot tables",
        "A pivot table sums up large data into a short report in just a few clicks.",
        [
          "Data must be a tidy table",
          "Drag columns to rows and values",
          "Refresh when the data changes",
        ],
      ],
      [
        "Making charts",
        "Charts help others understand data quickly. Choose the chart type that suits the message.",
        ["Bars for comparison", "Lines for trends", "Give it a clear title"],
      ],
      [
        "Conditional formatting",
        "Automatic colouring highlights important data, such as values below target.",
        [
          "Highlight values out of range",
          "Use colour sparingly",
          "Keep it easy to read",
        ],
      ],
      [
        "Printing and sharing",
        "Set the print area, orientation and repeated titles before printing or sending the file.",
        ["Set the print area", "Use print preview", "Save as PDF if needed"],
      ],
    ],
  },
  "google-workspace": {
    title: "Google Workspace for teamwork",
    chapters: [
      [
        "Organising Google Drive",
        "Keep files in a clear folder structure so your team can find them easily.",
        [
          "Make a clear folder structure",
          "Name files consistently",
          "Delete files you don't use",
        ],
      ],
      [
        "Sharing and access",
        "Choose who can view, comment on or edit each file.",
        [
          "Give only the access needed",
          "Check link access",
          "Remove access that isn't needed",
        ],
      ],
      [
        "Google Docs together",
        "Several people can write in the same document at the same time.",
        [
          "Use headings for structure",
          "Look at version history",
          "Use suggesting mode",
        ],
      ],
      [
        "Comments and suggestions",
        "Comments and suggesting mode make discussion easy without changing the document directly.",
        [
          "Tag people with @",
          "Resolve comments that are settled",
          "Use suggestions for changes",
        ],
      ],
      [
        "Google Sheets for teams",
        "Use Sheets for task lists, budgets or shared data.",
        [
          "Freeze the header row",
          "Use data validation",
          "Protect important ranges",
        ],
      ],
      [
        "Google Calendar",
        "Schedule meetings, invite people and attach the agenda in one invitation.",
        ["Check attendees' schedules", "Attach the agenda", "Set reminders"],
      ],
      [
        "Google Meet",
        "Online meetings can start straight from the calendar. Use screen sharing to present.",
        [
          "Join on time",
          "Mute when you're not speaking",
          "Share only the screen you need",
        ],
      ],
      [
        "Tidy team habits",
        "Small habits like naming files and updating status make teamwork smoother.",
        [
          "Agree on naming rules",
          "Update your work status",
          "Write down decisions",
        ],
      ],
    ],
  },
  "presentasi-slide": {
    title: "Slide presentation basics",
    chapters: [
      [
        "Planning your message",
        "Decide on one main message before making slides. Everything in the presentation should support it.",
        ["One main message", "Know your audience", "Set the goal of the talk"],
      ],
      [
        "Presentation structure",
        "Use an opening, a body and a closing so your audience can follow easily.",
        [
          "An opening that grabs attention",
          "A body with three main points",
          "A closing with a conclusion",
        ],
      ],
      [
        "Simple slide design",
        "Clean slides are easier to understand. Use little text and large type.",
        ["One idea per slide", "Large, clear type", "Consistent colours"],
      ],
      [
        "Using images and charts",
        "Images and charts help explain data or ideas quickly.",
        [
          "Choose relevant images",
          "Keep charts simple",
          "Name your data sources",
        ],
      ],
      [
        "Practising your talk",
        "Practise out loud a few times and watch the time.",
        [
          "Practise with a timer",
          "Record yourself and listen back",
          "Know the transitions between slides",
        ],
      ],
      [
        "Handling questions",
        "Listen to the whole question, then answer briefly and honestly.",
        [
          "Listen carefully",
          "Repeat the question if needed",
          "Be honest if you don't know yet",
        ],
      ],
      [
        "Presenting online",
        "When presenting online, make sure you are sharing the right screen and notifications are off.",
        [
          "Turn off notifications",
          "Share the right window",
          "Check in with your audience now and then",
        ],
      ],
    ],
  },
  "minggu-pertama": {
    title: "Your first week at a new office",
    chapters: [
      [
        "Getting ready for day one",
        "Make sure you know your start time, the location and the documents to bring.",
        [
          "Confirm the schedule and location",
          "Prepare your documents",
          "Plan your journey",
        ],
      ],
      [
        "Day one",
        "Introduce yourself warmly and note the names of the colleagues you meet.",
        ["Arrive early", "Introduce yourself", "Note names and roles"],
      ],
      [
        "Understanding your role",
        "Ask your manager what is expected of you in your first month.",
        [
          "Ask about early goals",
          "Learn how the team works",
          "Note your priorities",
        ],
      ],
      [
        "Learning the work culture",
        "Watch how the team communicates, makes decisions and manages time.",
        [
          "Watch before you judge",
          "Follow the team's habits",
          "Ask when in doubt",
        ],
      ],
      [
        "Asking good questions",
        "Asking questions is normal. Group a few together so you don't interrupt colleagues too often.",
        [
          "Try to find the answer first",
          "Group your questions",
          "Write down the answers",
        ],
      ],
      [
        "Building relationships",
        "Joining lunch or casual chats helps you get to know the team faster.",
        ["Join team activities", "Be friendly", "Offer to help"],
      ],
      [
        "Reviewing your first week",
        "At the end of the week, note what you have learned and what still needs clarifying.",
        [
          "Write down what you learned",
          "Note open questions",
          "Discuss them with your manager",
        ],
      ],
    ],
  },
  "email-profesional": {
    title: "Professional email communication",
    chapters: [
      [
        "A clear subject line",
        "An email's subject should describe its content and purpose in a few words.",
        [
          "Short and specific",
          "Name the action if needed",
          "Never leave it empty",
        ],
      ],
      [
        "Greeting",
        "Use a polite greeting that suits the recipient.",
        [
          "Match it to the recipient",
          "Spell the name correctly",
          "Avoid greetings that are too casual",
        ],
      ],
      [
        "Concise content",
        "Put the main point in the first paragraph. Start a new paragraph for each separate topic.",
        ["Main point first", "Short paragraphs", "One email, one topic"],
      ],
      [
        "The right tone",
        "Writing can sound harsher than you mean. Reread to make sure the tone is polite.",
        [
          "Use polite words",
          "Avoid writing in all capitals",
          "Reread before sending",
        ],
      ],
      [
        "Attachments",
        "Mention attachments in the email and make sure the file is attached before sending.",
        [
          "Mention attachments in the email",
          "Give files clear names",
          "Check the file size",
        ],
      ],
      [
        "Closing and signature",
        "End with a thank-you and a signature with your name and job title.",
        [
          "Say thank you",
          "Include your name and title",
          "Add your contact details",
        ],
      ],
      [
        "Replying and forwarding",
        "Use reply all only if every recipient needs to know. When forwarding, add brief context.",
        [
          "Think before replying all",
          "Add context when forwarding",
          "Reply in reasonable time",
        ],
      ],
      [
        "Mistakes to avoid",
        "Wrong recipients, forgotten attachments and typos are the most common mistakes.",
        ["Check the recipients", "Check the attachments", "Check the spelling"],
      ],
    ],
  },
  "manajemen-waktu": {
    title: "Time management for new employees",
    chapters: [
      [
        "Knowing your priorities",
        "Separate important tasks from merely urgent ones. Do the important ones first.",
        [
          "Important is not the same as urgent",
          "Write three priorities a day",
          "Ask your manager about priorities",
        ],
      ],
      [
        "Making a task list",
        "A task list helps you not forget work and see your progress.",
        [
          "Write specific tasks",
          "Break big tasks down",
          "Cross off what's done",
        ],
      ],
      [
        "Planning your day",
        "Block time for work that needs focus and leave room for the unexpected.",
        ["Block focus time", "Leave spare time", "Schedule breaks"],
      ],
      [
        "Reducing distractions",
        "Notifications and chat can break your focus. Set specific times to check messages.",
        [
          "Turn off notifications when focusing",
          "Check messages at set times",
          "Keep your desk tidy",
        ],
      ],
      [
        "Saying no politely",
        "If your workload is full, say so politely and offer another time.",
        [
          "Explain your current workload",
          "Offer another time",
          "Involve your manager if needed",
        ],
      ],
      [
        "Managing deadlines",
        "Note every deadline and speak up early if you might be late.",
        ["Note every deadline", "Start early", "Speak up if there's a problem"],
      ],
      [
        "Effective meetings",
        "Come prepared and note the decisions and follow-ups in every meeting.",
        [
          "Read the agenda before the meeting",
          "Note the decisions",
          "Follow up on tasks",
        ],
      ],
      [
        "Weekly review",
        "Take time at the end of the week to see what went well and what needs improving.",
        ["Review finished tasks", "Note what blocked you", "Plan next week"],
      ],
    ],
  },
};
