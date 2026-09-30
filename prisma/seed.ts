import { PrismaClient, Role, JobStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { generateSlug } from '../src/utils/slug';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Database Seed...');

  // 1. Seed Administrator from Environment Variables
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@jobcircular.gov.bd';
  const adminPassword = process.env.ADMIN_PASSWORD || 'AdminPassword123!';
  const adminName = process.env.ADMIN_NAME || 'System Administrator';

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(adminPassword, salt);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {
      name: adminName,
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
    },
    create: {
      name: adminName,
      email: adminEmail.toLowerCase(),
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
    },
  });

  console.log(`👤 Admin user seeded: ${admin.email}`);

  // 2. Seed Standard Job Categories
  const categoryNames = [
    'Government',
    'Private',
    'Bank',
    'NGO',
    'IT & Software',
    'Teaching',
    'Healthcare',
    'Defence',
    'Engineering',
    'Marketing',
    'Accounting',
    'Sales',
    'Customer Service',
    'Remote',
    'Internship',
    'Other',
  ];

  const categories = await Promise.all(
    categoryNames.map(async (name) => {
      const slug = generateSlug(name);
      return prisma.category.upsert({
        where: { slug },
        update: { name },
        create: {
          name,
          slug,
          description: `${name} job opportunities and circulars in Bangladesh.`,
        },
      });
    })
  );
  console.log(`📁 Seeded ${categories.length} job categories`);

  // 3. Seed Education Levels
  const educationNames = [
    'SSC',
    'HSC',
    'Diploma',
    'Bachelor',
    'Honours',
    'Masters',
    'PhD',
    'Other',
  ];

  const educationLevels = await Promise.all(
    educationNames.map(async (name) => {
      const slug = generateSlug(name);
      return prisma.educationLevel.upsert({
        where: { slug },
        update: { name },
        create: { name, slug },
      });
    })
  );
  console.log(`🎓 Seeded ${educationLevels.length} education levels`);

  // 4. Seed Locations
  const locationNames = [
    'Bangladesh',
    'Dhaka',
    'Chattogram',
    'Sylhet',
    'Moulvibazar',
    'Rajshahi',
    'Khulna',
    'Barishal',
    'Rangpur',
    'Mymensingh',
    'Remote',
    'Other',
  ];

  const locations = await Promise.all(
    locationNames.map(async (name) => {
      const slug = generateSlug(name);
      return prisma.location.upsert({
        where: { slug },
        update: { name },
        create: { name, slug },
      });
    })
  );
  console.log(`📍 Seeded ${locations.length} locations`);

  // 5. Seed Organizations
  const sampleOrganizations = [
    {
      name: 'Bangladesh Public Service Commission (BPSC)',
      description: 'Constitutional body established for the recruitment of civil service personnel.',
      website: 'http://www.bpsc.gov.bd',
      logo: 'https://images.unsplash.com/photo-1577495508048-b635879837f1?w=200',
    },
    {
      name: 'Bangladesh Bank',
      description: 'The central bank of Bangladesh responsible for monetary and financial stability.',
      website: 'https://www.bb.org.bd',
      logo: 'https://images.unsplash.com/photo-1601597111158-2fceff292cdc?w=200',
    },
    {
      name: 'Brain Station 23',
      description: 'A leading global software development and digital transformation company.',
      website: 'https://brainstation-23.com',
      logo: 'https://images.unsplash.com/photo-1551434678-e076c223a692?w=200',
    },
    {
      name: 'BRAC Bangladesh',
      description: 'International development organisation based in Bangladesh.',
      website: 'https://www.brac.net',
      logo: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=200',
    },
    {
      name: 'Square Pharmaceuticals Ltd.',
      description: 'The largest pharmaceutical company in Bangladesh providing healthcare products.',
      website: 'https://www.squarepharma.com.bd',
      logo: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200',
    },
  ];

  const organizations = await Promise.all(
    sampleOrganizations.map(async (org) => {
      const slug = generateSlug(org.name);
      return prisma.organization.upsert({
        where: { slug },
        update: {
          name: org.name,
          description: org.description,
          website: org.website,
          logo: org.logo,
        },
        create: {
          name: org.name,
          slug,
          description: org.description,
          website: org.website,
          logo: org.logo,
        },
      });
    })
  );
  console.log(`🏢 Seeded ${organizations.length} organizations`);

  // Map lookups
  const govCat = categories.find((c) => c.name === 'Government')!;
  const bankCat = categories.find((c) => c.name === 'Bank')!;
  const itCat = categories.find((c) => c.name === 'IT & Software')!;
  const ngoCat = categories.find((c) => c.name === 'NGO')!;
  const healthCat = categories.find((c) => c.name === 'Healthcare')!;

  const bachelorEdu = educationLevels.find((e) => e.name === 'Bachelor')!;
  const mastersEdu = educationLevels.find((e) => e.name === 'Masters')!;
  const honoursEdu = educationLevels.find((e) => e.name === 'Honours')!;

  const dhakaLoc = locations.find((l) => l.name === 'Dhaka')!;
  const allBdLoc = locations.find((l) => l.name === 'Bangladesh')!;
  const remoteLoc = locations.find((l) => l.name === 'Remote')!;

  // 6. Seed Sample Jobs
  const now = new Date();
  const sampleJobsData = [
    {
      title: '47th BCS Examination Circular 2026',
      slug: '47th-bcs-examination-circular-2026',
      organizationId: organizations[0].id,
      description:
        'Official recruitment circular for 47th Bangladesh Civil Service (BCS) cadre officer positions across various government ministries.',
      responsibilities:
        'Execute executive, administrative, and technical functions in designated government cadre posts with integrity.',
      requirements:
        'Candidates must hold a recognized Bachelor or Honours degree from an accredited university. Bangladeshi citizenship required.',
      eligibility: 'Age between 21 to 32 years as per official gazette.',
      applicationProcess:
        'Apply online via official BPSC teletalk portal. Submit application fee through Teletalk prepaid mobile.',
      vacancy: 3140,
      salary: 'BDT 22,000 - 53,060 (Grade 9)',
      experience: 'Fresh graduates eligible',
      ageLimit: '21-32 Years',
      gender: 'Both Male and Female',
      applicationFee: 'BDT 700',
      publishedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      applicationStart: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      deadline: new Date(now.getTime() + 25 * 24 * 60 * 60 * 1000),
      officialUrl: 'http://bpsc.teletalk.com.bd',
      applicationUrl: 'http://bpsc.teletalk.com.bd/apply',
      status: JobStatus.PUBLISHED,
      featured: true,
      categoryIds: [govCat.id],
      educationLevelIds: [bachelorEdu.id, honoursEdu.id],
      locationIds: [allBdLoc.id],
    },
    {
      title: 'Assistant Director (General) - Officer Recruitment',
      slug: 'assistant-director-general-bangladesh-bank-2026',
      organizationId: organizations[1].id,
      description:
        'Bangladesh Bank Bankers Selection Committee Secretariat invites online applications for the post of Assistant Director (General).',
      responsibilities:
        'Assist in banking regulation, monetary policy analysis, foreign exchange inspections, and financial stability surveillance.',
      requirements:
        'Four-year Bachelor or Master degree in Economics, Finance, Business, Public Administration, Statistics or related disciplines with minimum two first divisions/classes.',
      eligibility: 'Age maximum 30 years (32 for quota candidates).',
      applicationProcess:
        'Submit online CV tracking form at Bangladesh Bank e-recruitment portal.',
      vacancy: 120,
      salary: 'BDT 22,000 - 53,060 (National Pay Scale Grade 9)',
      experience: 'No prior experience required',
      ageLimit: 'Max 30 Years',
      gender: 'All',
      applicationFee: 'BDT 200',
      publishedAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
      applicationStart: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      deadline: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000), // Closing soon (< 3 days)
      officialUrl: 'https://erecruitment.bb.org.bd',
      applicationUrl: 'https://erecruitment.bb.org.bd/onlineapp/generalreq.php',
      status: JobStatus.PUBLISHED,
      featured: true,
      categoryIds: [bankCat.id, govCat.id],
      educationLevelIds: [bachelorEdu.id, mastersEdu.id],
      locationIds: [dhakaLoc.id],
    },
    {
      title: 'Senior Full Stack Software Engineer (Node.js / React / TypeScript)',
      slug: 'senior-full-stack-engineer-brain-station-23',
      organizationId: organizations[2].id,
      description:
        'Join Brain Station 23 high-performance fintech squad building next-generation scalable financial APIs and web applications.',
      responsibilities:
        'Architect and implement scalable Node.js microservices, maintain high code coverage, conduct peer reviews, and mentor junior engineers.',
      requirements:
        '4+ years of professional full-stack development experience with Node.js, TypeScript, PostgreSQL, and modern frontend frameworks.',
      eligibility: 'B.Sc. in CSE, EEE, Software Engineering or equivalent experience.',
      applicationProcess: 'Apply directly through Brain Station 23 careers portal with resume and GitHub profile.',
      vacancy: 5,
      salary: 'BDT 120,000 - 180,000 / month',
      experience: '4-7 Years',
      ageLimit: 'Not specified',
      gender: 'Any',
      applicationFee: 'Free',
      publishedAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      applicationStart: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      deadline: new Date(now.getTime() + 18 * 24 * 60 * 60 * 1000),
      officialUrl: 'https://brainstation-23.com/careers',
      applicationUrl: 'https://brainstation-23.com/careers/apply-fullstack',
      status: JobStatus.PUBLISHED,
      featured: true,
      categoryIds: [itCat.id],
      educationLevelIds: [bachelorEdu.id],
      locationIds: [dhakaLoc.id, remoteLoc.id],
    },
    {
      title: 'Project Coordinator - Youth Education & Empowerment',
      slug: 'project-coordinator-brac-bangladesh',
      organizationId: organizations[3].id,
      description:
        'BRAC Education Programme is hiring a Project Coordinator to oversee community learning centers and skills training initiatives.',
      responsibilities:
        'Lead project planning, field monitoring, stakeholder engagement, and quarterly impact assessments.',
      requirements:
        'Master’s degree in Social Science, Development Studies, or Education with at least 3 years development sector experience.',
      eligibility: 'Must be willing to travel to project field areas across divisions.',
      applicationProcess: 'Submit your profile on BRAC e-recruitment portal.',
      vacancy: 8,
      salary: 'Negotiable (Competitive NGO package)',
      experience: '3+ Years',
      ageLimit: 'Max 40 Years',
      gender: 'All',
      applicationFee: 'Free',
      publishedAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      applicationStart: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      deadline: new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000),
      officialUrl: 'https://careers.brac.net',
      applicationUrl: 'https://careers.brac.net/jobs/project-coordinator',
      status: JobStatus.PUBLISHED,
      featured: false,
      categoryIds: [ngoCat.id],
      educationLevelIds: [mastersEdu.id],
      locationIds: [allBdLoc.id, dhakaLoc.id],
    },
    {
      title: 'Medical Promotion Officer (MPO)',
      slug: 'medical-promotion-officer-square-pharma',
      organizationId: organizations[4].id,
      description:
        'Square Pharmaceuticals is inviting energetic candidates for walk-in interviews for the post of Medical Promotion Officer.',
      responsibilities:
        'Promote pharmaceutical products to healthcare professionals, achieve sales targets, and maintain market feedback.',
      requirements:
        'Graduate in any discipline with Science up to SSC/HSC level. Strong communication skills in Bengali and English.',
      eligibility: 'Age below 30 years.',
      applicationProcess: 'Attend walk-in interview with complete CV, original certificates, and national ID.',
      vacancy: 50,
      salary: 'Attractive salary with DA, TA, and festival bonuses',
      experience: 'Freshers welcome',
      ageLimit: 'Below 30 Years',
      gender: 'Male / Female',
      applicationFee: 'Free',
      publishedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
      applicationStart: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
      deadline: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000),
      officialUrl: 'https://squarepharma.com.bd/career',
      applicationUrl: 'https://squarepharma.com.bd/career/mpo-apply',
      status: JobStatus.PUBLISHED,
      featured: false,
      categoryIds: [healthCat.id],
      educationLevelIds: [bachelorEdu.id, honoursEdu.id],
      locationIds: [allBdLoc.id],
    },
  ];

  for (const jobData of sampleJobsData) {
    const { categoryIds, educationLevelIds, locationIds, ...jobCore } = jobData;

    const existingJob = await prisma.job.findUnique({ where: { slug: jobCore.slug } });
    if (!existingJob) {
      await prisma.job.create({
        data: {
          ...jobCore,
          createdById: admin.id,
          categories: {
            create: categoryIds.map((categoryId) => ({ categoryId })),
          },
          educationLevels: {
            create: educationLevelIds.map((educationLevelId) => ({ educationLevelId })),
          },
          locations: {
            create: locationIds.map((locationId) => ({ locationId })),
          },
          attachments: {
            create: [
              {
                title: 'Official Circular Notification (PDF)',
                url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                type: 'CIRCULAR',
              },
            ],
          },
        },
      });
    }
  }

  console.log('✅ Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
