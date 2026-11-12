-- 019_official_stacks_and_mentor.sql
-- Keep ONLY official PGI Tech Stack (7) & Non-Tech Stack (6) courses active
-- and keep ONLY DHAKSHANA MOORTHY as the active mentor.

-- 1. Clean up unwanted mentors safely (clear FKs only if tables exist)
DO $$
BEGIN
  IF to_regclass('public.internship_applications') IS NOT NULL THEN
    UPDATE public.internship_applications
    SET assigned_mentor_id = NULL
    WHERE assigned_mentor_id IN (
      SELECT id FROM public.mentors
      WHERE lower(email) <> 'checkmail@dhakshanamoorthy.in'
        AND lower(name) NOT LIKE '%dhakshana%'
    );
  END IF;

  IF to_regclass('public.student_queries') IS NOT NULL THEN
    UPDATE public.student_queries
    SET assigned_mentor_id = NULL
    WHERE assigned_mentor_id IN (
      SELECT id FROM public.mentors
      WHERE lower(email) <> 'checkmail@dhakshanamoorthy.in'
        AND lower(name) NOT LIKE '%dhakshana%'
    );
  END IF;
END $$;

DELETE FROM public.mentors
WHERE lower(email) <> 'checkmail@dhakshanamoorthy.in'
  AND lower(name) NOT LIKE '%dhakshana%';

INSERT INTO public.mentors (name, email, phone, domain, title, bio, active)
VALUES (
  'DHAKSHANA MOORTHY',
  'checkmail@dhakshanamoorthy.in',
  '7708668085',
  'Web Development',
  'Mentor',
  '',
  true
)
ON CONFLICT (email) DO UPDATE
SET active = true;

-- 2. Deactivate legacy/unwanted courses while preserving FKs for historical enrollments/orders
UPDATE public.courses
SET active = false
WHERE lower(trim(title)) NOT IN (
  'web development & full stack development',
  'app development',
  'python programming',
  'artificial intelligence & machine learning',
  'data science & analytics',
  'ui/ux design',
  'iot & embedded systems',
  'human resource management',
  'marketing',
  'finance & accounting',
  'digital marketing',
  'business development',
  'sales'
);

-- 3. Upsert all 13 official Tech Stack & Non-Tech Stack courses as active
WITH official_tracks(title, description, duration, skills, benefits, base_price_paise) AS (
  VALUES
    (
      'Web Development & Full Stack Development',
      'Learn how websites are structured, styled, made interactive, tested, and published online. Build a simple website using HTML, CSS, and JavaScript, then learn the basics of full-stack development.',
      '10 Days (30 Hours)',
      ARRAY['Visual Studio Code', 'Google Chrome', 'HTML', 'CSS', 'JavaScript', 'GitHub', 'GitHub Pages'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'App Development',
      'Learn mobile app design, user interactions, app logic, data storage, testing, and basic Android-style app building using MIT App Inventor.',
      '10 Days (30 Hours)',
      ARRAY['MIT App Inventor', 'Browser', 'Android phone or emulator', 'TinyDB'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Python Programming',
      'Learn the basics of Python through short coding exercises. Practise using input, conditions, loops, functions, files, and simple automation.',
      '10 Days (30 Hours)',
      ARRAY['Python 3', 'IDLE or Visual Studio Code', 'Terminal', 'Basic Python modules'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Artificial Intelligence & Machine Learning',
      'Understand everyday uses of AI and learn beginner-level machine learning concepts. Explore simple datasets, model training, and responsible use of AI tools.',
      '10 Days (30 Hours)',
      ARRAY['Beginner-friendly AI tools', 'Google Colab or Jupyter Notebook', 'Sample datasets', 'Spreadsheet software'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Data Science & Analytics',
      'Learn how to collect, organize, clean, understand, and present data. Use simple spreadsheet exercises and beginner Python tools to create charts and reports.',
      '10 Days (30 Hours)',
      ARRAY['Microsoft Excel or Google Sheets', 'Python', 'Google Colab or Jupyter Notebook', 'Pandas', 'Power BI'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'UI/UX Design',
      'Learn how to plan and design easy-to-use website and mobile app screens. Practise layouts, colours, typography, wireframes, and clickable prototypes.',
      '10 Days (30 Hours)',
      ARRAY['Figma', 'Browser', 'Paper and pencil for early wireframes'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'IoT & Embedded Systems',
      'Understand how sensors and small electronic boards work together to collect information and control devices. Build simple beginner projects using a microcontroller.',
      '10 Days (30 Hours)',
      ARRAY['Arduino IDE', 'Arduino or ESP32 board', 'Breadboard', 'LEDs & resistors', 'Basic sensors', 'USB cable'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Human Resource Management',
      'Understand the basic work of an HR team, from finding candidates and arranging interviews to onboarding employees and maintaining records.',
      '10 Days (30 Hours)',
      ARRAY['Microsoft Excel or Google Sheets', 'Word or Google Docs', 'Email', 'Sample HR forms'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Marketing',
      'Learn how businesses understand customers, study competitors, plan marketing activities, and communicate the value of a product or service.',
      '10 Days (30 Hours)',
      ARRAY['Google Forms', 'Spreadsheets', 'Presentation software', 'Internet research'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Finance & Accounting',
      'Learn basic accounting and financial concepts using easy examples. Practise recording transactions, preparing simple summaries, and managing a basic budget.',
      '10 Days (30 Hours)',
      ARRAY['Microsoft Excel or Google Sheets', 'Calculator', 'Sample invoices and receipts'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Digital Marketing',
      'Learn how businesses promote products and services online. Practise creating content, understanding social media, and exploring basic SEO and campaign results.',
      '10 Days (30 Hours)',
      ARRAY['Canva', 'Social media platforms', 'Google Trends', 'Google Search', 'Spreadsheets'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Business Development',
      'Understand how businesses find new opportunities, connect with potential clients, maintain relationships, and plan activities that support business growth.',
      '10 Days (30 Hours)',
      ARRAY['Spreadsheets', 'Email', 'Presentation software', 'Public business directories'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    ),
    (
      'Sales',
      'Learn the basic sales process, how to understand customer needs, explain products clearly, respond to questions, and maintain simple sales records.',
      '10 Days (30 Hours)',
      ARRAY['Spreadsheets', 'Email', 'Presentation software', 'Sample product catalogue or brochure'],
      ARRAY['Official Completion Certificate', 'Complimentary 1-Page Project Report', '30 Hours Live Practical Training'],
      999900
    )
),
updated AS (
  UPDATE public.courses c
  SET
    description = ot.description,
    duration = ot.duration,
    skills = ot.skills,
    benefits = ot.benefits,
    base_price_paise = ot.base_price_paise,
    active = true
  FROM official_tracks ot
  WHERE lower(trim(c.title)) = lower(trim(ot.title))
  RETURNING lower(trim(c.title)) AS matched_title
)
INSERT INTO public.courses (title, description, duration, skills, benefits, base_price_paise, active)
SELECT ot.title, ot.description, ot.duration, ot.skills, ot.benefits, ot.base_price_paise, true
FROM official_tracks ot
WHERE NOT EXISTS (
  SELECT 1 FROM public.courses c WHERE lower(trim(c.title)) = lower(trim(ot.title))
);
