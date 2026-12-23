import { Lead, Agent, Team, LendingPartner, DispositionConfig, Notification, type DispositionType, type LeadStage, type ProductType, type EmploymentType, type Priority, type STBStatus } from "@/types/lms";
import { calculatePriority, defaultPriorityConfig } from "@/utils/priorityEngine";
import { buildCreditReport } from "@/services/experianSandbox";

// Teams
export const teams: Team[] = [
  { id: "team-1", name: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", agentCount: 5 },
  { id: "team-2", name: "Mumbai Team", managerId: "mgr-2", managerName: "Anjali Kapoor", agentCount: 5 },
];

// Agents
export const agents: Agent[] = [
  { id: "agent-1", name: "Amit Verma", email: "amit.verma@rupeeq.com", phone: "9811204567", teamId: "team-1", teamName: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", status: "active", joinedAt: "2024-01-15", leadsAssigned: 120, leadsConverted: 28 },
  { id: "agent-2", name: "Sneha Gupta", email: "sneha.gupta@rupeeq.com", phone: "9958317402", teamId: "team-1", teamName: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", status: "active", joinedAt: "2024-02-01", leadsAssigned: 95, leadsConverted: 22 },
  { id: "agent-3", name: "Rahul Jain", email: "rahul.jain@rupeeq.com", phone: "8826450913", teamId: "team-1", teamName: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", status: "active", joinedAt: "2024-03-10", leadsAssigned: 80, leadsConverted: 15 },
  { id: "agent-4", name: "Meera Patel", email: "meera.patel@rupeeq.com", phone: "9717086254", teamId: "team-1", teamName: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", status: "active", joinedAt: "2024-01-20", leadsAssigned: 110, leadsConverted: 30 },
  { id: "agent-5", name: "Karan Singh", email: "karan.singh@rupeeq.com", phone: "7838291640", teamId: "team-1", teamName: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", status: "inactive", joinedAt: "2024-04-05", leadsAssigned: 45, leadsConverted: 8 },
  { id: "agent-6", name: "Pooja Reddy", email: "pooja.reddy@rupeeq.com", phone: "9820563178", teamId: "team-2", teamName: "Mumbai Team", managerId: "mgr-2", managerName: "Anjali Kapoor", status: "active", joinedAt: "2024-02-15", leadsAssigned: 100, leadsConverted: 25 },
  { id: "agent-7", name: "Deepak Nair", email: "deepak.nair@rupeeq.com", phone: "9004718326", teamId: "team-2", teamName: "Mumbai Team", managerId: "mgr-2", managerName: "Anjali Kapoor", status: "active", joinedAt: "2024-03-01", leadsAssigned: 88, leadsConverted: 20 },
  { id: "agent-8", name: "Anita Desai", email: "anita.desai@rupeeq.com", phone: "8879340652", teamId: "team-2", teamName: "Mumbai Team", managerId: "mgr-2", managerName: "Anjali Kapoor", status: "active", joinedAt: "2024-01-10", leadsAssigned: 130, leadsConverted: 35 },
  { id: "agent-9", name: "Priya Sharma", email: "priya.sharma@rupeeq.com", phone: "9650127843", teamId: "team-1", teamName: "Delhi NCR Team", managerId: "mgr-1", managerName: "Vikram Mehta", status: "active", joinedAt: "2023-06-01", leadsAssigned: 50, leadsConverted: 12 },
  { id: "agent-10", name: "Ravi Kumar", email: "ravi.kumar@rupeeq.com", phone: "9167284590", teamId: "team-2", teamName: "Mumbai Team", managerId: "mgr-2", managerName: "Anjali Kapoor", status: "active", joinedAt: "2023-07-15", leadsAssigned: 60, leadsConverted: 15 },
];

// Lending Partners
export const lendingPartners: LendingPartner[] = [
  { id: "lp-1", name: "HDFC Bank", products: ["personal_loan", "home_loan"], integrationType: "api", minCreditScore: 700, maxFoir: 55, minIncome: 25000, status: "active" },
  { id: "lp-2", name: "ICICI Bank", products: ["personal_loan", "credit_card"], integrationType: "api", minCreditScore: 680, maxFoir: 60, minIncome: 20000, status: "active" },
  { id: "lp-3", name: "Bajaj Finserv", products: ["personal_loan", "business_loan"], integrationType: "portal", minCreditScore: 650, maxFoir: 65, minIncome: 18000, status: "active" },
  { id: "lp-4", name: "Tata Capital", products: ["personal_loan", "loan_against_property"], integrationType: "email", minCreditScore: 720, maxFoir: 50, minIncome: 30000, status: "active" },
  { id: "lp-5", name: "Axis Bank", products: ["home_loan", "personal_loan", "credit_card"], integrationType: "api", minCreditScore: 690, maxFoir: 58, minIncome: 22000, status: "inactive" },
];

// Grouped Disposition Config
export const dispositionConfigs: DispositionConfig[] = [
  // Follow-Up
  { type: "hot_follow_up", label: "Hot Follow-Up", category: "follow_up", group: "Follow-Up", requiresFollowUp: true },
  { type: "warm_follow_up", label: "Warm Follow-Up", category: "follow_up", group: "Follow-Up", requiresFollowUp: true },
  { type: "cold_follow_up", label: "Cold Follow-Up", category: "follow_up", group: "Follow-Up", requiresFollowUp: true },
  { type: "document_follow_up", label: "Document Follow-Up", category: "follow_up", group: "Follow-Up", requiresFollowUp: true },
  { type: "callback_requested", label: "Callback Requested", category: "follow_up", group: "Follow-Up", requiresFollowUp: true },
  { type: "price_discussion_pending", label: "Price Discussion Pending", category: "follow_up", group: "Follow-Up", requiresFollowUp: true },
  // Not Contactable
  { type: "number_busy", label: "Number Busy", category: "not_contactable", group: "Not Contactable", requiresFollowUp: true },
  { type: "no_response", label: "No Response / Ringing", category: "not_contactable", group: "Not Contactable", requiresFollowUp: true },
  { type: "switched_off", label: "Switched Off", category: "not_contactable", group: "Not Contactable", requiresFollowUp: true },
  { type: "invalid_number", label: "Invalid Number", category: "not_contactable", group: "Not Contactable", requiresFollowUp: false },
  { type: "call_dropped", label: "Call Dropped", category: "not_contactable", group: "Not Contactable", requiresFollowUp: true },
  { type: "wrong_number", label: "Wrong Number", category: "not_contactable", group: "Not Contactable", requiresFollowUp: false },
  // Not Interested
  { type: "already_has_loan", label: "Already Has Loan", category: "not_interested", group: "Not Interested", requiresFollowUp: false },
  { type: "does_not_need", label: "Does Not Need", category: "not_interested", group: "Not Interested", requiresFollowUp: false },
  { type: "rate_too_high", label: "Rate Too High", category: "not_interested", group: "Not Interested", requiresFollowUp: false },
  { type: "will_decide_later", label: "Will Decide Later", category: "not_interested", group: "Not Interested", requiresFollowUp: true },
  { type: "chose_competitor", label: "Chose Competitor", category: "not_interested", group: "Not Interested", requiresFollowUp: false },
  // Negative
  { type: "language_barrier", label: "Language Barrier", category: "negative", group: "Negative", requiresFollowUp: false },
  { type: "hung_up", label: "Hung Up", category: "negative", group: "Negative", requiresFollowUp: false },
  // BRE Ineligible
  { type: "credit_score_low", label: "Credit Score Low", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  { type: "income_below", label: "Income Below Threshold", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  { type: "age_outside", label: "Age Outside Range", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  { type: "pin_not_serviceable", label: "PIN Not Serviceable", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  { type: "too_many_loans", label: "Too Many Active Loans", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  { type: "high_dpd", label: "High DPD", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  { type: "recent_writeoff", label: "Recent Write-Off", category: "bre_ineligible", group: "BRE Ineligible", requiresFollowUp: false },
  // Documents Pending
  { type: "pan_not_available", label: "PAN Not Available", category: "documents_pending", group: "Documents Pending", requiresFollowUp: true },
  { type: "income_proof_not_ready", label: "Income Proof Not Ready", category: "documents_pending", group: "Documents Pending", requiresFollowUp: true },
  { type: "address_proof_pending", label: "Address Proof Pending", category: "documents_pending", group: "Documents Pending", requiresFollowUp: true },
  { type: "bank_statement_not_available", label: "Bank Statement Not Available", category: "documents_pending", group: "Documents Pending", requiresFollowUp: true },
  { type: "photo_id_missing", label: "Photo ID Missing", category: "documents_pending", group: "Documents Pending", requiresFollowUp: true },
  // Outcome
  { type: "stb_qualified", label: "STB Qualified", category: "outcome", group: "Outcome", requiresFollowUp: true },
  { type: "duplicate", label: "Duplicate Lead", category: "outcome", group: "Outcome", requiresFollowUp: false },
  // Closed
  { type: "closed_sanctioned_elsewhere", label: "Sanctioned Elsewhere", category: "closed", group: "Closed", requiresFollowUp: false },
  { type: "closed_changed_mind", label: "Changed Mind", category: "closed", group: "Closed", requiresFollowUp: false },
  { type: "closed_unreachable", label: "Permanently Unreachable", category: "closed", group: "Closed", requiresFollowUp: false },
  // Legacy
  { type: "connected_interested", label: "Connected - Interested", category: "connected", group: "Connected", requiresFollowUp: true },
  { type: "connected_not_interested", label: "Connected - Not Interested", category: "connected", group: "Connected", requiresFollowUp: false },
  { type: "connected_callback", label: "Callback Requested", category: "connected", group: "Connected", requiresFollowUp: true },
  { type: "not_contactable", label: "Not Contactable", category: "not_connected", group: "Not Connected", requiresFollowUp: true },
  { type: "ringing_no_answer", label: "Ringing - No Answer", category: "not_connected", group: "Not Connected", requiresFollowUp: true },
  { type: "busy", label: "Busy", category: "not_connected", group: "Not Connected", requiresFollowUp: true },
  { type: "dnc", label: "DNC", category: "not_connected", group: "Not Connected", requiresFollowUp: false },
  { type: "documents_pending", label: "Documents Pending", category: "outcome", group: "Documents", requiresFollowUp: true },
  { type: "bre_eligible", label: "BRE - Eligible", category: "outcome", group: "BRE", requiresFollowUp: true },
  { type: "bre_ineligible", label: "BRE - Ineligible", category: "outcome", group: "BRE", requiresFollowUp: false },
  { type: "stb_initiated", label: "STB Initiated", category: "outcome", group: "STB", requiresFollowUp: true },
  { type: "stb_approved", label: "STB Approved", category: "outcome", group: "STB", requiresFollowUp: true },
  { type: "stb_declined", label: "STB Declined", category: "outcome", group: "STB", requiresFollowUp: false },
  { type: "disbursed", label: "Disbursed", category: "outcome", group: "Outcome", requiresFollowUp: false },
];

export const dispositionGroups = (): { group: string; items: DispositionConfig[] }[] => {
  const groups: { group: string; items: DispositionConfig[] }[] = [];
  const primaryGroups = ["Follow-Up", "Not Contactable", "Not Interested", "Negative", "Compliance", "Documents Pending", "Outcome", "Closed"];
  for (const g of primaryGroups) {
    const items = dispositionConfigs.filter(d => d.group === g);
    if (items.length) groups.push({ group: g, items });
  }
  return groups;
};

const names = ["Rajesh Khanna","Sunita Devi","Mohd Irfan","Lakshmi Narayan","Vikram Chauhan","Nisha Agarwal","Suresh Babu","Fatima Begum","Arjun Rao","Kavita Mishra","Dinesh Thakur","Rekha Pandey","Sanjay Dubey","Asha Kumari","Manoj Tiwari","Geeta Sinha","Ramprasad Yadav","Zainab Khan","Harish Chandra","Padma Lakshmi","Gopal Krishna","Savitri Devi","Naresh Agarwal","Mumtaz Patel","Vijay Shankar","Usha Rani","Prakash Joshi","Salma Sheikh","Ashok Mehta","Kamla Devi","Bharat Bhushan","Parveen Akhtar","Sunil Sharma","Annapurna Iyer","Ramesh Chand","Indira Soni","Arun Kapoor","Sarita Gupta","Mukesh Agrawal","Lata Deshmukh","Raghav Mehra","Shobha Rajan","Nilesh Puri","Rina Chakraborty","Satish Kale","Uma Mahesh","Jagdish Prasad","Rubina Sayyed","Kishore Bhat","Malti Sharma","Aditya Bhandari","Pallavi Kulkarni","Imran Qureshi","Devendra Yadav","Snehal Joshi","Rohit Malhotra","Tanvi Shah","Yogesh Pawar","Farhan Ansari","Meenal Deshpande","Chandan Prasad","Bhavna Solanki","Sameer Kulkarni","Anjum Sheikh","Girish Rao","Neeta Bansal","Pravin Salunkhe","Shilpa Menon","Alok Ranjan","Trupti Naik","Hemant Choudhary","Ritika Bajaj","Zubair Ahmed","Vandana Rathore","Sachin Gaikwad","Preeti Dhawan","Om Prakash","Swati Mahajan","Nitin Kadam","Ayesha Siddiqui","Basant Kumar","Jyoti Vaidya","Mahesh Pillai","Komal Ahuja","Tarun Sethi","Renuka Prabhu","Vishal Tomar","Sneha Barve","Rizwan Shaikh","Deepti Saxena","Kailash Meena","Aarti Wagh","Sundar Raman","Poonam Chhabra","Abhijit Ghosh","Varsha Lele","Faizal Memon","Nandini Rao","Jitendra Verma","Sharmila Bose","Amol Jadhav","Ruchi Kalra","Naveen Reddy","Sheetal Nikam","Kabir Chopra","Divya Menon","Sarfaraz Khan","Anushka Dubey","Mangesh Patil","Leela Krishnan","Vivek Anand","Priyanka Rane","Iqbal Hussain","Rashmi Kaul","Dattatray More","Kirti Bhagat","Ashwin Kamath","Nazia Parveen","Bhaskar Dutt","Seema Chauhan","Lokesh Yadav","Aparna Iyengar","Rehan Sheikh","Charulata Desai","Ganesh Shetty","Madhuri Wankhede","Suraj Chauhan","Ekta Malviya","Noor Fatima","Prashant Kale"];

function maskPan(p: string) { return p.slice(0, 4) + "XXXX" + p.slice(-2); }

/**
 * Deterministic pseudo-random generator (mulberry32) so the demo dataset is
 * identical on every page load — leads, scores and history never shuffle.
 */
let seedState = 0x9e3779b9;
function rand() {
  seedState |= 0;
  seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randomFrom<T>(arr: T[]): T { return arr[Math.floor(rand() * arr.length)]; }
function randomInt(min: number, max: number) { return Math.floor(rand() * (max - min + 1)) + min; }

const stages: LeadStage[] = ["new","contacted","interested","bank_selected","stb_submitted","approved","declined","disbursed","closed_lost"];
const products: ProductType[] = ["personal_loan","home_loan","business_loan","credit_card","loan_against_property"];
const priorities: Priority[] = ["hot","warm","cold"];
export const defaultLeadSources = ["Website","Google Ads","Facebook","Referral","Partner","Walk-in","IVR","WhatsApp","Email Campaign"];
const leadSources = defaultLeadSources;
const cityData: Record<string, { state: string; pins: string[] }> = {
  "Mumbai": { state: "Maharashtra", pins: ["400053", "400067", "400076", "400101"] },
  "Thane": { state: "Maharashtra", pins: ["400601", "400607", "400615"] },
  "Pune": { state: "Maharashtra", pins: ["411014", "411027", "411045", "411057"] },
  "Nagpur": { state: "Maharashtra", pins: ["440010", "440022", "440034"] },
  "Nashik": { state: "Maharashtra", pins: ["422005", "422009", "422013"] },
  "New Delhi": { state: "Delhi", pins: ["110019", "110034", "110075", "110092"] },
  "Gurugram": { state: "Haryana", pins: ["122001", "122002", "122018"] },
  "Faridabad": { state: "Haryana", pins: ["121001", "121006", "121009"] },
  "Noida": { state: "Uttar Pradesh", pins: ["201301", "201304", "201310"] },
  "Ghaziabad": { state: "Uttar Pradesh", pins: ["201002", "201010", "201014"] },
  "Lucknow": { state: "Uttar Pradesh", pins: ["226010", "226016", "226021"] },
  "Kanpur": { state: "Uttar Pradesh", pins: ["208001", "208012", "208027"] },
  "Bengaluru": { state: "Karnataka", pins: ["560034", "560066", "560078", "560102"] },
  "Hyderabad": { state: "Telangana", pins: ["500032", "500049", "500072", "500081"] },
  "Chennai": { state: "Tamil Nadu", pins: ["600020", "600042", "600096", "600119"] },
  "Coimbatore": { state: "Tamil Nadu", pins: ["641004", "641018", "641035"] },
  "Kochi": { state: "Kerala", pins: ["682016", "682024", "682030"] },
  "Kolkata": { state: "West Bengal", pins: ["700019", "700064", "700091", "700156"] },
  "Ahmedabad": { state: "Gujarat", pins: ["380015", "380054", "380059"] },
  "Surat": { state: "Gujarat", pins: ["395007", "395009", "395017"] },
  "Vadodara": { state: "Gujarat", pins: ["390007", "390015", "390020"] },
  "Jaipur": { state: "Rajasthan", pins: ["302012", "302017", "302021"] },
  "Indore": { state: "Madhya Pradesh", pins: ["452001", "452010", "452016"] },
  "Bhopal": { state: "Madhya Pradesh", pins: ["462011", "462016", "462039"] },
  "Chandigarh": { state: "Chandigarh", pins: ["160017", "160022", "160036"] },
  "Patna": { state: "Bihar", pins: ["800001", "800014", "800020"] },
};
const cities = Object.keys(cityData);
const salariedEmployers = ["Tata Consultancy Services","Infosys Ltd","Wipro Ltd","HCL Technologies","Tech Mahindra","Larsen & Toubro","Reliance Retail","Maruti Suzuki India","Mahindra & Mahindra","Asian Paints","HDFC Life Insurance","ICICI Lombard","Bharti Airtel","Accenture India","Cognizant Technology Solutions","Capgemini India","Genpact India","Flipkart Internet","Apollo Hospitals","Indian Railways","BSNL","Hindustan Unilever","Titan Company","UltraTech Cement","Sun Pharmaceutical","Dr. Reddy's Laboratories","Concentrix India","Delhivery Ltd","Kendriya Vidyalaya Sangathan","Max Healthcare"];
const selfEmployedProfiles = ["Chartered Accountant (Own Practice)","Consulting Physician (Own Clinic)","Freelance Software Consultant","Insurance & Mutual Fund Advisor","Architect (Own Practice)","Tax & GST Consultant","Coaching Centre Proprietor","Real Estate Consultant","Advocate (Own Practice)","Interior Designer (Freelance)"];
const businessSuffixes = ["Traders","Enterprises","Textiles","Electricals","Motors","Medical Stores","Agro Foods","Hardware & Paints","Garments","Tours & Travels","General Stores","Steel Fabricators","Packaging Industries","Logistics"];
const mobilePrefixes = ["98","99","97","96","95","93","91","90","89","88","87","86","84","82","81","80","79","78","77","76","75","73","70","63","62"];
const emailDomains = ["gmail.com","gmail.com","gmail.com","gmail.com","yahoo.co.in","outlook.com","rediffmail.com","hotmail.com"];
const connectedCallNotes = [
  "Spoke to customer, needs funds for daughter's wedding in February. Will share salary slips by evening.",
  "Comparing our offer with a top-up from existing bank. Wants rate below 11.5%. Call back tomorrow after 6 PM.",
  "Explained tenure options and EMI. Comfortable with 48 months. PAN and Aadhaar received on WhatsApp.",
  "Customer was in a meeting, asked to call again after 4 PM.",
  "Wants balance transfer of existing personal loan plus top-up. Requested loan statement from current lender.",
  "Salary credited to HDFC Bank account. Last 6 months' bank statement still pending.",
  "Confirmed interest and explained the consent SMS. Waiting for customer to confirm.",
  "Medical requirement, needs disbursal within a week. Marked as priority.",
  "Travelling this week, asked to reconnect on Monday morning.",
  "Discussed processing fee and foreclosure charges. Will discuss with spouse and confirm.",
  "Funds required for business expansion. GST returns and 2 years' ITR requested.",
  "Home renovation requirement. Customer asked for EMI under ₹18,000 — shared 60-month option.",
];
const notConnectedCallNotes = [
  "Ringing, no answer. Second attempt today.",
  "Number busy, will retry in the evening slot.",
  "Phone switched off. Sent introduction message on WhatsApp.",
  "Call disconnected after two rings.",
  "Not reachable, out of coverage area. Retry tomorrow at 11 AM.",
];
const followUpNotes = [
  "Collect last 3 months' salary slips and Form 16",
  "Confirm upload of 6 months' bank statement",
  "Update customer on sanction status from lender",
  "Reconfirm loan amount and tenure",
  "Collect address proof (rent agreement or electricity bill)",
  "Callback as requested, evening slot",
];
const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);
const notConnectedDispositions: DispositionType[] = ["number_busy", "no_response", "switched_off"];
const stageDispositions: Record<LeadStage, DispositionType[]> = {
  new: ["no_response"],
  contacted: ["callback_requested", "warm_follow_up", "number_busy", "cold_follow_up", "no_response", "switched_off"],
  interested: ["hot_follow_up", "document_follow_up", "warm_follow_up", "income_proof_not_ready", "pan_not_available"],
  bank_selected: ["stb_qualified", "document_follow_up", "hot_follow_up"],
  stb_submitted: ["stb_qualified"],
  approved: ["stb_qualified"],
  declined: ["stb_qualified"],
  disbursed: ["stb_qualified"],
  closed_lost: ["already_has_loan", "does_not_need"],
};
const earlierConnectedDispositions: DispositionType[] = ["warm_follow_up", "callback_requested", "document_follow_up", "hot_follow_up"];
const loanBook: { type: string; months: [number, number]; lenders: string[] }[] = [
  { type: "Personal Loan", months: [8, 48], lenders: ["HDFC Bank", "ICICI Bank", "Bajaj Finance", "IDFC FIRST Bank", "Axis Bank"] },
  { type: "Two-Wheeler Loan", months: [6, 30], lenders: ["Bajaj Finance", "HDFC Bank", "IDFC FIRST Bank"] },
  { type: "Car Loan", months: [12, 60], lenders: ["State Bank of India", "HDFC Bank", "Axis Bank", "Kotak Mahindra Bank"] },
  { type: "Consumer Durable Loan", months: [3, 12], lenders: ["Bajaj Finance", "IDFC FIRST Bank"] },
  { type: "Home Loan", months: [60, 200], lenders: ["State Bank of India", "HDFC Bank", "ICICI Bank"] },
];
const newDispositions: DispositionType[] = ["hot_follow_up","warm_follow_up","cold_follow_up","document_follow_up","callback_requested","number_busy","no_response","switched_off","already_has_loan","does_not_need","stb_qualified","pan_not_available","income_proof_not_ready"];

function generatePAN(surname: string) {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  // Individual PAN: 3 letters + "P" + surname initial + 4 digits + check letter.
  return Array.from({length:3},()=>letters[randomInt(0,25)]).join("") + "P" + surname[0].toUpperCase() + randomInt(1000,9999) + letters[randomInt(0,25)];
}

function daysAgo(d: number) {
  const date = new Date();
  date.setDate(date.getDate() - d);
  return date.toISOString();
}

function generateLeads(): Lead[] {
  return names.map((name, i) => {
    // Every 3rd lead is a "prime" profile: high bureau score, low FOIR and
    // strong income so it passes every active partner's BRE thresholds —
    // guarantees eligible leads exist in every agent/team for demos.
    const stageForProfile = stages[i % stages.length];
    // Leads that reached a lender passed eligibility, declined ones did not,
    // and early-stage leads are an even mix.
    const isPrime = ["bank_selected", "stb_submitted", "approved", "disbursed"].includes(stageForProfile)
      ? true
      : stageForProfile === "declined"
        ? false
        : Math.floor(i / stages.length) % 2 === 0;
    const nameParts = name.split(" ");
    const firstName = nameParts[0];
    const surname = nameParts[nameParts.length - 1];
    const employmentType: EmploymentType = i % 5 < 3 ? "salaried" : i % 5 === 3 ? "self_employed" : "business_owner";
    const companyName = employmentType === "salaried"
      ? randomFrom(salariedEmployers)
      : employmentType === "self_employed"
        ? randomFrom(selfEmployedProfiles)
        : `${surname} ${randomFrom(businessSuffixes)}`;
    const income = roundTo(isPrime ? randomInt(60000, 180000) : randomInt(18000, 160000), 500);
    const rawObligations = Math.floor((isPrime ? randomInt(0, Math.round(income * 0.3)) : randomInt(0, Math.round(income * 0.55))) / 100) * 100;
    // Below ₹2,000 a month there is no meaningful running loan.
    const obligations = rawObligations < 2000 ? 0 : rawObligations;
    const productType = randomFrom(products);
    const loanAmount = productType === "home_loan" || productType === "loan_against_property"
      ? roundTo(income * randomInt(40, 70), 100000)
      : productType === "credit_card"
        ? roundTo(income * randomInt(2, 4), 10000)
        : productType === "business_loan"
          ? roundTo(income * randomInt(12, 30), 50000)
          : roundTo(income * randomInt(8, 20), 25000);
    const foir = Math.round((obligations / income) * 100);
    // Round-robin across every stage so each module shows all statuses.
    const stage = stages[i % stages.length];
    const stageDisps = stageDispositions[stage];
    const disp = stageDisps[Math.floor(i / stages.length) % stageDisps.length];
    const agentIdx = (i % agents.length) + 1;
    const agent = agents[agentIdx - 1];
    const teamId = agent.teamId;
    const mobile = `${randomFrom(mobilePrefixes)}${randomInt(10000000, 99999999)}`;
    const pan = generatePAN(surname);
    // Fresh leads were allocated in the last two days; a few older ones are about to expire.
    const allocDays = stage === "new" ? randomInt(0, 2) : i % 7 === 3 && ["contacted", "interested"].includes(stage) ? randomInt(87, 89) : randomInt(3, 60);
    const lastActivityDays = randomInt(0, Math.min(allocDays, 14));
    const creditScore = isPrime ? randomInt(740, 830) : randomInt(560, 715);
    const city = randomFrom(cities);
    const source = randomFrom(leadSources);


    // New leads have not been dialled yet. For the rest, calls run oldest to
    // newest and the latest call carries the lead's current disposition.
    const callCount = stage === "new" ? 0 : randomInt(1, 5);
    const callDays = Array.from({ length: callCount }, () => randomInt(0, allocDays)).sort((x, y) => y - x);
    const callLogs = callDays.map((day, ci) => {
      const isLatest = ci === callCount - 1;
      const callDisp: DispositionType = isLatest
        ? disp
        : rand() > 0.45
          ? notConnectedDispositions[(i + ci) % notConnectedDispositions.length]
          : earlierConnectedDispositions[(i + ci) % earlierConnectedDispositions.length];
      const connected = !notConnectedDispositions.includes(callDisp);
      const needsFollowUp = !["already_has_loan", "does_not_need", "stb_qualified"].includes(callDisp);
      return {
        id: `call-${i}-${ci}`,
        timestamp: daysAgo(day),
        outcome: (connected ? "connected" : "not_connected") as "connected" | "not_connected",
        duration: connected ? randomInt(45, 540) : 0,
        disposition: callDisp,
        notes: connected ? connectedCallNotes[(i + ci * 5) % connectedCallNotes.length] : notConnectedCallNotes[(i + ci) % notConnectedCallNotes.length],
        agentId: `agent-${agentIdx}`,
        agentName: agents[agentIdx - 1].name,
        nextAction: (callDisp === "stb_qualified" ? "stb" : needsFollowUp ? "follow_up" : "close") as "follow_up" | "stb" | "close" | "none",
        followUpDate: needsFollowUp ? daysAgo(day - randomInt(1, 3)) : null,
      };
    });

    // Deterministic spread of overdue / today / upcoming / completed follow-ups so
    // every agent, team and the org view always demonstrate each bucket.
    const followUpPlans: { offset: number; status: "pending" | "completed" | "missed" }[] =
      i % 3 === 0
        ? [
            { offset: -(1 + (i % 5)), status: i % 9 === 0 ? "missed" : "pending" },
            { offset: 0, status: "pending" },
            { offset: 1 + (i % 6), status: "pending" },
          ]
        : i % 3 === 1
          ? [
              { offset: 0, status: "pending" },
              { offset: 2 + (i % 5), status: "pending" },
              { offset: -(2 + (i % 4)), status: "completed" },
            ]
          : [
              { offset: -(1 + (i % 3)), status: "pending" },
              { offset: 3 + (i % 7), status: "pending" },
              { offset: -(5 + (i % 6)), status: "completed" },
            ];

    // Finished journeys have no open follow-ups left.
    const journeyOver = ["closed_lost", "declined", "disbursed"].includes(stage);
    const followUps = (stage === "new" ? [] : followUpPlans).map((rawPlan, fi) => {
      const plan = journeyOver ? { offset: -(2 + fi * 3 + (i % 4)), status: "completed" as const } : rawPlan;
      const when = new Date();
      when.setDate(when.getDate() + plan.offset);
      when.setHours(plan.offset === 0 ? Math.min(23, new Date().getHours() + 1) : 11, 0, 0, 0);
      return {
        id: `fu-${i}-${fi}`,
        scheduledAt: when.toISOString(),
        type: (["call", "document_collection", "stb_follow_up"] as const)[(i + fi) % 3],
        status: plan.status,
        notes: followUpNotes[(i + fi) % followUpNotes.length],
        subType: fi === 0 ? "hot_follow_up" : undefined,
      };
    });



    // Running loans always add up to the monthly obligation shown on the profile.
    const loanCount = obligations === 0 ? 0 : obligations < 12000 ? 1 : randomInt(1, 3);
    const emiShares = loanCount === 3 ? [0.5, 0.3, 0.2] : loanCount === 2 ? [0.65, 0.35] : [1];
    let emiLeft = obligations;
    const existingLoans = Array.from({ length: loanCount }, (_, li) => {
      const emi = li === loanCount - 1 ? emiLeft : Math.round((obligations * emiShares[li]) / 100) * 100;
      emiLeft -= emi;
      const book = emi >= 18000 ? loanBook[li === 0 ? 4 : 2] : emi >= 7000 ? loanBook[(i + li) % 3 === 0 ? 2 : 0] : loanBook[[1, 3, 0][(i + li) % 3]];
      const tenure = randomInt(book.months[0], book.months[1]);
      return {
        id: `loan-${i}-${li}`,
        bankName: randomFrom(book.lenders),
        loanType: book.type,
        outstandingAmount: roundTo(emi * tenure * 0.82, 1000),
        emi,
        tenure,
      };
    });

    const activePartners = lendingPartners.filter(lp => lp.status === "active");
    const offering = activePartners.filter(lp => lp.products.includes(productType));
    const partnersForProduct = offering.length ? offering : activePartners;
    const selectedBanks = ["bank_selected", "stb_submitted", "approved", "disbursed"].includes(stage)
      ? partnersForProduct.slice(0, randomInt(1, 2)).map(lp => ({
          partnerId: lp.id,
          partnerName: lp.name,
          productType,
          selectedAt: daysAgo(randomInt(1, 20)),
          selectedBy: `agent-${agentIdx}`,
        }))
      : [];

    const submissionStages = ["stb_submitted", "approved", "disbursed", "declined"];
    const partner = partnersForProduct[i % partnersForProduct.length];
    const submittedDays = randomInt(1, 15);
    const sanction = roundTo(Math.min(loanAmount, randomInt(100000, 1500000)), 10000);
    // Leads sitting in stb_submitted alternate between "submitted" and "under_review"
    // so the partner pipeline shows the full status ladder.
    const stbStatus: STBStatus =
      stage === "approved" ? "approved"
      : stage === "disbursed" ? "disbursed"
      : stage === "declined" ? "declined"
      : i % 2 === 0 ? "submitted" : "under_review";

    const stbSubmissions = submissionStages.includes(stage) ? [{
      id: `stb-${i}-1`,
      partnerId: partner.id,
      partnerName: partner.name,
      submittedAt: daysAgo(submittedDays),
      status: stbStatus,
      approvedAmount: stbStatus === "approved" || stbStatus === "disbursed" ? sanction : null,
      sanctionAmount: stbStatus === "approved" || stbStatus === "disbursed" ? sanction : null,
      disbursedAmount: stbStatus === "disbursed" ? roundTo(sanction * 0.98, 100) : null,
      disbursementDate: stbStatus === "disbursed" ? daysAgo(randomInt(1, 5)) : null,
      remarks: stbStatus === "declined"
        ? "Declined under lender credit policy"
        : stbStatus === "under_review"
          ? "Credit appraisal in progress with lender"
          : "Application logged in with lender",
      integrationType: partner.integrationType,
      applicationRef: `${partner.name.split(" ")[0].toUpperCase()}-${100000 + i}`,
      decisionReasons: stbStatus === "declined" ? ["Credit score below partner cut-off", "High existing obligations"] : undefined,
      statusHistory: stbStatus === "submitted" ? [] : [{
        status: stbStatus,
        previousStatus: "submitted" as STBStatus,
        at: daysAgo(Math.max(0, submittedDays - randomInt(1, 3))),
        note: stbStatus === "declined" ? "Partner declined the application" : `Partner moved application to ${stbStatus.replace("_", " ")}`,
        source: "partner_api" as const,
        actorName: partner.name,
        sanctionAmount: stbStatus === "approved" || stbStatus === "disbursed" ? sanction : null,
        disbursedAmount: stbStatus === "disbursed" ? roundTo(sanction * 0.98, 100) : null,
      }],
    }] : [];


    const noteTexts = [
      "Customer prefers calls after 6 PM on weekdays.",
      "Salary account with HDFC Bank. Stable employer, 4+ years in current job.",
      "Co-applicant (spouse) income can be clubbed if a higher amount is needed.",
      "KYC documents received and verified against PAN.",
      "Asked for part-prepayment option without charges.",
      "Existing personal loan closes in 3 months, obligations will reduce.",
    ];
    const leadNotes = Array.from({ length: randomInt(0, 3) }, (_, ni) => ({
      id: `note-${i}-${ni}`,
      text: noteTexts[(i + ni) % noteTexts.length],
      createdAt: daysAgo(randomInt(0, allocDays)),
      agentId: `agent-${agentIdx}`,
      agentName: agents[agentIdx - 1].name,
    }));

    return {
      id: `lead-${i + 1}`,
      name,
      mobile,
      email: `${firstName.toLowerCase()}${i % 3 === 0 ? "" : "."}${surname.toLowerCase()}${i % 4 === 0 ? "" : randomInt(71, 99)}@${randomFrom(emailDomains)}`,
      pan: maskPan(pan),
      dob: `${1968 + randomInt(0, 32)}-${String(randomInt(1, 12)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}`,
      city,
      state: cityData[city].state,
      pinCode: randomFrom(cityData[city].pins),
      companyName,
      employmentType,
      monthlyIncome: income,
      existingObligations: obligations,
      foir,
      productType,
      loanAmount,
      stage,
      disposition: disp,
      priority: "cold" as Priority, // will be recalculated by engine
      source,
      leadSource: source,
      
      assignedAgentId: `agent-${agentIdx}`,
      assignedTeamId: teamId,
      creditScore,
      existingLoans,
      selectedBanks,
      stbSubmissions,
      callLogs,
      followUps,
      notes: leadNotes,
      createdAt: daysAgo(allocDays + randomInt(0, 10)),
      lastActivityAt: callDays.length ? daysAgo(callDays[callDays.length - 1]) : daysAgo(allocDays),
      allocatedAt: daysAgo(allocDays),
      consentStatus: submissionStages.includes(stage)
        ? "received"
        : stage === "bank_selected" || stage === "interested"
          ? (i % 3 === 0 ? "sent" : "received")
          : "not_sent",
      retryCount: stage !== "new" && notConnectedDispositions.includes(disp) ? randomInt(1, 5) : 0,
      expiresAt: daysAgo(-(90 - allocDays)),
    };
  });
}

// Every lead that reached bank selection already has its bureau report on file.
const bureauStages: LeadStage[] = ["bank_selected", "stb_submitted", "approved", "declined", "disbursed"];
const rawLeads = generateLeads().map((lead, i) => {
  if (!bureauStages.includes(lead.stage) && !(lead.stage === "interested" && i % 2 === 0)) return lead;
  const agent = agents.find(a => a.id === lead.assignedAgentId);
  const firstSubmission = lead.stbSubmissions[0]?.submittedAt;
  const pulledAt = firstSubmission
    ? new Date(new Date(firstSubmission).getTime() - 86400000).toISOString()
    : lead.lastActivityAt;
  return {
    ...lead,
    creditReport: buildCreditReport({ lead, pulledBy: agent?.name ?? "System", pulledByRole: "agent", pulledAt }),
  };
});
// Apply priority engine to all leads
export const leads: Lead[] = rawLeads.map(lead => ({
  ...lead,
  priority: calculatePriority(lead, defaultPriorityConfig),
}));

// Staff screens show each agent's real book: assigned leads and disbursed cases.
agents.forEach(agent => {
  const book = leads.filter(l => l.assignedAgentId === agent.id);
  agent.leadsAssigned = book.length;
  agent.leadsConverted = book.filter(l => l.stage === "disbursed").length;
});

export const getLeadsForAgent = (agentId: string) => leads.filter(l => l.assignedAgentId === agentId);
export const getLeadsForTeam = (teamId: string) => leads.filter(l => l.assignedTeamId === teamId);
export const getAgentsForTeam = (teamId: string) => agents.filter(a => a.teamId === teamId);
export const getDispositionLabel = (d: DispositionType) => dispositionConfigs.find(c => c.type === d)?.label ?? d.replace(/_/g, " ");
export const getStageLabel = (s: LeadStage) => ({
  new: "New", contacted: "Contacted", interested: "Interested", bank_selected: "Bank Selected",
  stb_submitted: "STB Submitted", approved: "Approved", declined: "Declined",
  disbursed: "Disbursed", closed_lost: "Closed Lost",
}[s]);
export const getProductLabel = (p: ProductType) => ({
  personal_loan: "Personal Loan", home_loan: "Home Loan", business_loan: "Business Loan",
  credit_card: "Credit Card", loan_against_property: "Loan Against Property",
}[p]);

// Mock Notifications (includes manager-specific team events)
export const mockNotifications: Notification[] = [
  // Agent-scoped (own leads)
  { id: "n-1", type: "follow_up_due", title: "Follow-Up Due", message: "Follow-up with Rajesh Khanna is due in 30 minutes", timestamp: daysAgo(0), read: false, leadId: "lead-1", scope: "agent", agentId: "agent-1" },
  { id: "n-2", type: "follow_up_missed", title: "Missed Follow-Up", message: "You missed a follow-up with Sunita Devi", timestamp: daysAgo(0), read: false, leadId: "lead-2", scope: "agent", agentId: "agent-1" },
  { id: "n-3", type: "lead_expiry", title: "Lead Expiring Soon", message: "Lead Mohd Irfan expires in 2 days", timestamp: daysAgo(0), read: false, leadId: "lead-3", scope: "agent", agentId: "agent-1" },
  { id: "n-4", type: "consent_received", title: "Consent Received", message: "Consent SMS confirmed for Lakshmi Narayan", timestamp: daysAgo(0), read: true, leadId: "lead-4", scope: "agent", agentId: "agent-1" },
  { id: "n-5", type: "new_allocation", title: "New Lead Allocated", message: "3 new leads have been assigned to you", timestamp: daysAgo(0), read: true, scope: "agent", agentId: "agent-1", clickTarget: "/leads" },
  { id: "n-6", type: "stb_status_update", title: "STB Update", message: "HDFC Bank approved loan for Vikram Chauhan", timestamp: daysAgo(1), read: true, leadId: "lead-5", scope: "agent", agentId: "agent-1" },
  { id: "n-7", type: "lead_reassigned", title: "Lead Reassigned", message: "Lead Nisha Agarwal reassigned to you from Sneha Gupta", timestamp: daysAgo(1), read: true, leadId: "lead-6", scope: "agent", agentId: "agent-1" },
  { id: "n-8", type: "follow_up_due", title: "Follow-Up Due", message: "Document collection follow-up with Arjun Rao", timestamp: daysAgo(0), read: false, leadId: "lead-9", scope: "agent", agentId: "agent-1" },
  // Manager / team-scoped
  { id: "n-9", type: "agent_missed_fu", title: "Agent Missed Follow-Up", message: "Amit Verma missed a follow-up with Rekha Pandey", timestamp: daysAgo(0), read: false, leadId: "lead-12", scope: "team", teamId: "team-1" },
  { id: "n-10", type: "nc_escalation", title: "5+ NC Escalation", message: "Suresh Babu has 5+ not contactable attempts — requires manager review", timestamp: daysAgo(0), read: false, leadId: "lead-7", scope: "team", teamId: "team-1" },
  { id: "n-11", type: "agent_not_logged_in", title: "Agent Not Logged In", message: "Karan Singh has not logged in today", timestamp: daysAgo(0), read: false, scope: "team", teamId: "team-1", clickTarget: "/group-management" },
  { id: "n-12", type: "stb_initiated_by_agent", title: "STB Initiated", message: "Sneha Gupta initiated STB for Vikram Chauhan to HDFC Bank", timestamp: daysAgo(0), read: false, leadId: "lead-5", scope: "team", teamId: "team-1" },
  { id: "n-13", type: "lead_expiry", title: "Team Leads Expiring", message: "3 team leads expiring within 48 hours", timestamp: daysAgo(0), read: false, scope: "team", teamId: "team-1", clickTarget: "/group-leads" },
  { id: "n-14", type: "stb_status_update", title: "STB Approved", message: "ICICI Bank approved loan for Fatima Begum — agent: Rahul Jain", timestamp: daysAgo(0), read: true, leadId: "lead-8", scope: "team", teamId: "team-1" },
  // Org / cluster-head-scoped
  { id: "n-15", type: "agent_not_logged_in", title: "Agent Not Logged In", message: "Agent Ravi Kumar (Mumbai Team) has not logged in today", timestamp: daysAgo(0), read: false, scope: "org", clickTarget: "/staff-management" },
  { id: "n-16", type: "nc_escalation", title: "Team Missed F/U Threshold", message: "Delhi NCR Team has exceeded 10 missed follow-ups this week", timestamp: daysAgo(0), read: false, scope: "org", clickTarget: "/org-follow-ups" },
  { id: "n-17", type: "stb_status_update", title: "Group STB Update", message: "Bajaj Finserv declined loan for Manoj Tiwari — Manager: Vikram Mehta, Agent: Meera Patel", timestamp: daysAgo(0), read: false, leadId: "lead-15", scope: "org" },
  { id: "n-18", type: "lead_reassigned", title: "Override Confirmation", message: "You overrode a Closed/Lost disposition on lead Arjun Rao — lead moved to Contacted", timestamp: daysAgo(1), read: true, leadId: "lead-9", scope: "org" },
  { id: "n-19", type: "agent_not_logged_in", title: "Manager Not Logged In", message: "Manager Anjali Kapoor has not logged in today", timestamp: daysAgo(0), read: false, scope: "org", clickTarget: "/staff-management" },
  { id: "n-20", type: "nc_escalation", title: "Consent Risk Alert", message: "3 leads contacted without consent in Mumbai Team", timestamp: daysAgo(0), read: false, scope: "org", clickTarget: "/audit-trail" },
  // Admin / data-admin-scoped
  { id: "n-21", type: "new_allocation", title: "Unallocated Pool Alert", message: "22 leads from Partner source remain unallocated for 48 hours", timestamp: daysAgo(0), read: false, scope: "admin", clickTarget: "/admin/allocation" },
  { id: "n-22", type: "stb_status_update", title: "Stale STB Pool", message: "5 STB submissions pending >7 days across organisation", timestamp: daysAgo(0), read: false, scope: "admin", clickTarget: "/admin/pools" },
  { id: "n-23", type: "config_changed", title: "Config Change Logged", message: "Allocation mode changed from Manual to Round Robin by Rohit Kapoor", timestamp: daysAgo(0), read: true, scope: "admin", clickTarget: "/audit-trail" },
  { id: "n-24", type: "lead_reassigned", title: "Staff Deactivated", message: "Agent Karan Singh deactivated. 12 leads need reassignment.", timestamp: daysAgo(1), read: true, scope: "admin", clickTarget: "/admin/staff" },
  { id: "n-25", type: "batch_uploaded", title: "Batch Uploaded", message: "RupeeQ_PL_GoogleAds_Dec18.csv uploaded — 238 valid rows awaiting allocation", timestamp: daysAgo(0), read: false, scope: "admin", clickTarget: "/admin/upload" },
];

import type { UserRole } from "@/types/lms";
export function getNotificationsForRole(role: UserRole, agentId: string, teamId: string): Notification[] {
  return mockNotifications.filter(n => {
    if (role === "agent") return n.scope === "agent" && (!n.agentId || n.agentId === agentId);
    if (role === "manager") return n.scope === "agent" && (!n.agentId || n.agentId === agentId)
      || n.scope === "team" && (!n.teamId || n.teamId === teamId);
    if (role === "cluster_head") return n.scope === "team" || n.scope === "org";
    if (role === "data_admin") return n.scope === "admin" || n.scope === "org";
    return false;
  });
}

// Performance mock data
export const performanceData = [
  { month: "Jul 2026", allocated: 22, contacted: 18, contactRate: 82, stbCount: 8, stbRate: 36, approved: 5, disbursedCount: 3, disbursedAmount: 1500000, followUpCompliance: 88 },
  { month: "Aug 2026", allocated: 25, contacted: 21, contactRate: 84, stbCount: 10, stbRate: 40, approved: 6, disbursedCount: 4, disbursedAmount: 2200000, followUpCompliance: 91 },
  { month: "Sep 2026", allocated: 20, contacted: 17, contactRate: 85, stbCount: 7, stbRate: 35, approved: 4, disbursedCount: 3, disbursedAmount: 1800000, followUpCompliance: 85 },
  { month: "Oct 2026", allocated: 28, contacted: 24, contactRate: 86, stbCount: 12, stbRate: 43, approved: 7, disbursedCount: 5, disbursedAmount: 2800000, followUpCompliance: 92 },
  { month: "Nov 2026", allocated: 30, contacted: 26, contactRate: 87, stbCount: 14, stbRate: 47, approved: 9, disbursedCount: 6, disbursedAmount: 3500000, followUpCompliance: 94 },
  { month: "Dec 2026", allocated: 18, contacted: 15, contactRate: 83, stbCount: 6, stbRate: 33, approved: 3, disbursedCount: 2, disbursedAmount: 1200000, followUpCompliance: 90 },
];
