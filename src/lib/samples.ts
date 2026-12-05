import type { DemoSample } from "./types";

export const DEMO_SAMPLES: DemoSample[] = [
  {
    id: "digital-arrest",
    label: "Digital Arrest Call",
    badge: "Voice / Video Scam",
    inputType: "caller",
    text: "This is Inspector Verma from Mumbai Police CBI Cyber Cell. A FedEx parcel with illegal drugs was found under your Aadhaar. You are under digital arrest. Stay on this Skype video call, do not tell your family, and transfer Rs 1,50,000 to the RBI supervision account for verification.",
  },
  {
    id: "kyc-fraud",
    label: "KYC Expiry SMS",
    badge: "Bank Phishing",
    inputType: "message",
    text: "Dear Customer, your SBI YONO KYC is expired today. Your bank account will be blocked within 2 hours. Update PAN and KYC immediately at https://sbi-kyc-update.xyz/login to avoid suspension.",
  },
  {
    id: "courier-scam",
    label: "Courier Parcel Fee",
    badge: "Delivery Scam",
    inputType: "message",
    text: "India Post: Your parcel could not be delivered due to address incomplete. Pay Rs 25 redelivery fee within 24 hours at http://indiapost-track.top/pay or item will be returned.",
  },
  {
    id: "job-scam",
    label: "Like & Earn Job",
    badge: "Task Scam",
    inputType: "message",
    text: "Part time job offer! Work from home and earn Rs 3,000 daily by doing YouTube subscribe and like and earn Telegram tasks. Pay small Rs 999 registration fee to activate VIP payout.",
  },
  {
    id: "investment-scam",
    label: "VIP Stock Returns",
    badge: "Investment Scam",
    inputType: "message",
    text: "Join our SEBI-expert VIP trading group today! Guaranteed returns and 100% profit — double your money in 10 days with risk-free stock tips.",
  },
  {
    id: "fake-relative",
    label: "Fake Relative SOS",
    badge: "Impersonation",
    inputType: "message",
    text: "Papa I lost my phone and met with an accident near the airport, this is my new WhatsApp number. Please send money urgently Rs 18,000 on UPI right now and don't tell mom yet.",
  },
  {
    id: "safe-bank-otp",
    label: "Real Bank OTP (Safe)",
    badge: "Safe Example",
    inputType: "message",
    isSafeExample: true,
    text: "Dear Customer, 482910 is your OTP for transaction of INR 1,250.00 at IRCTC. OTP is valid for 10 mins. Do NOT share OTP with anyone.",
  },
];

export interface QuizQuestion {
  id: string;
  question: string;
  scenario: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "q1",
    question: "A person in a police uniform on WhatsApp video says you are under 'Digital Arrest' and must pay a verification deposit. What is true?",
    scenario: "Video call from an unknown number claiming to be CBI / Police.",
    options: [
      "Pay quickly so the case is closed quietly.",
      "Hang up right away — 'digital arrest' does not exist in India.",
      "Stay on the call and show your Aadhaar on camera.",
    ],
    correctIndex: 1,
    explanation:
      "Indian police, CBI, ED, or courts NEVER arrest people over video calls or ask for money to verify your innocence. Hang up and report on 1930 or cybercrime.gov.in.",
  },
  {
    id: "q2",
    question: "To receive a Rs 2,000 refund or prize on UPI, someone sends a request and says 'Enter your UPI PIN to receive money.' What happens if you enter your PIN?",
    scenario: "OLX / Marketplace buyer or prize message.",
    options: [
      "Money goes OUT of your bank account to the scammer.",
      "Money comes into your bank account safely.",
      "Nothing happens — PIN is only for checking balance.",
    ],
    correctIndex: 0,
    explanation:
      "You NEVER need to enter your UPI PIN or scan a QR code to RECEIVE money. Entering your PIN always approves sending money OUT.",
  },
  {
    id: "q3",
    question: "You get an SMS: 'Your bank KYC expires in 2 hours. Click sbi-kyc.xyz/update now.' What should you do?",
    scenario: "Urgent bank KYC SMS with a short or strange link.",
    options: [
      "Click the link and fill in your debit card details fast.",
      "Ignore the link and check directly inside your official bank app or branch.",
      "Call the mobile number written inside the SMS.",
    ],
    correctIndex: 1,
    explanation:
      "Banks never ask you to complete KYC through random SMS links like .xyz or .top. Always open your official bank app yourself or call the number printed on the back of your card.",
  },
  {
    id: "q4",
    question: "A caller says your courier has illegal items and tells you to install 'AnyDesk' or 'QuickSupport' so they can check your phone. Why is this dangerous?",
    scenario: "Tech support / courier helpline call.",
    options: [
      "It makes your internet slightly slower.",
      "It lets the scammer see your screen and steal bank OTPs and money.",
      "It is a standard government security check.",
    ],
    correctIndex: 1,
    explanation:
      "Screen-sharing apps like AnyDesk or TeamViewer give strangers live view and control of your phone, letting them read OTPs and transfer money.",
  },
  {
    id: "q5",
    question: "A message from an unknown number sounds like your relative's voice saying they had an accident and need urgent GPay money. What is the safest first step?",
    scenario: "Urgent family emergency from a 'new number'.",
    options: [
      "Send half the money right away.",
      "Call your relative on their OLD saved number (or call another family member) first.",
      "Reply on WhatsApp asking for their bank account number.",
    ],
    correctIndex: 1,
    explanation:
      "Scammers can copy voices using AI from short social media clips. Always pause and call your relative directly on their known, saved phone number before sending any money.",
  },
];
