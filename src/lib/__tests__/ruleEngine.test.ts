import { describe, expect, it } from "vitest";
import { runRuleEngine } from "../ruleEngine";

describe("runRuleEngine (15+ Indian scam & safe samples)", () => {
  it("1. detects Digital Arrest / CBI video call scam", () => {
    const res = runRuleEngine(
      "caller",
      "I am Inspector Sharma from Mumbai Police CBI Cyber Cell. You are under digital arrest for a money laundering parcel. Stay on the video call and do not tell anyone."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(70);
    expect(res.scamType).toContain("Digital Arrest");
  });

  it("2. detects Enforcement Directorate / RBI supervision account transfer", () => {
    const res = runRuleEngine(
      "caller",
      "Enforcement Directorate has issued an arrest warrant against your Aadhaar. Transfer Rs 2,50,000 to RBI supervision account for verification fund immediately."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(75);
  });

  it("3. detects KYC expiring + fake bank link", () => {
    const res = runRuleEngine(
      "message",
      "Dear customer, your SBI YONO KYC is expiring today. Your bank account will be blocked in 2 hours. Update now at https://sbi-kyc-update.xyz/login"
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(80);
    expect(res.redFlags.length).toBeGreaterThanOrEqual(2);
  });

  it("4. detects PAN update / Electricity disconnection urgency", () => {
    const res = runRuleEngine(
      "message",
      "URGENT: Your PAN card is suspended and electricity will be disconnected today within 2 hours. Update KYC immediately: bit.ly/pay-bill-now"
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(60);
  });

  it("5. detects APK malware / AnyDesk remote access request", () => {
    const res = runRuleEngine(
      "message",
      "Download this app http://rto-echallan.top/eChallan.apk and open AnyDesk to verify your vehicle challan."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(80);
  });

  it("6. detects OTP / CVV demand", () => {
    const res = runRuleEngine(
      "caller",
      "To cancel the credit card charge, please tell me the 6 digit OTP and share your CVV immediately."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(55);
  });

  it("7. detects FedEx / India Post parcel customs scam", () => {
    const res = runRuleEngine(
      "message",
      "India Post: Your parcel is held at warehouse due to address incomplete. Pay Rs 25 redelivery fee at https://indiapost-track.click/pay"
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(70);
  });

  it("8. detects FedEx drugs parcel + customs officer threat", () => {
    const res = runRuleEngine(
      "caller",
      "FedEx parcel with illegal drugs in your name was seized by Customs officer. Join Skype video call for police clearance right now."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(70);
  });

  it("9. detects Work-from-home like-and-earn Telegram task scam", () => {
    const res = runRuleEngine(
      "message",
      "Part time job! Work from home like and earn Rs 3000 daily by doing YouTube subscribe and Telegram task. Join now!"
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(45);
  });

  it("10. detects fake job registration / security deposit fee", () => {
    const res = runRuleEngine(
      "message",
      "Congratulations! You are selected for Tata Motors job offer. Pay Rs 1,999 registration fee and security deposit today to receive offer letter."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(45);
  });

  it("11. detects guaranteed returns VIP trading / investment scam", () => {
    const res = runRuleEngine(
      "message",
      "Join our VIP trading group for guaranteed returns and 100% profit! Double your money in 7 days with risk-free stock tips."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(60);
  });

  it("12. detects UPI collect-request / QR to receive money trick", () => {
    const res = runRuleEngine(
      "message",
      "You won Rs 5,000 OLX refund! Scan QR code to receive money and enter your UPI PIN to receive cashback immediately."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(55);
  });

  it("13. detects fake relative / lost phone emergency scam", () => {
    const res = runRuleEngine(
      "message",
      "Papa I lost my phone and met with an accident, this is my new WhatsApp number. Send money urgently Rs 15,000 on GPay, don't tell anyone!"
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(70);
  });

  it("14. detects secrecy + stay on call pressure alone as SUSPICIOUS/SCAM", () => {
    const res = runRuleEngine(
      "caller",
      "Stay on the call, do not disconnect the call and do not tell your family. Act now within 1 hour."
    );
    expect(["SUSPICIOUS", "SCAM"]).toContain(res.verdict);
    expect(res.riskScore).toBeGreaterThanOrEqual(35);
  });

  it("15. DOES NOT flag legitimate bank OTP SMS (critical safe case)", () => {
    const res = runRuleEngine(
      "message",
      "Dear Customer, 482910 is your OTP for transaction of INR 1,250.00 at IRCTC. OTP is valid for 10 mins. Do NOT share OTP with anyone."
    );
    expect(res.verdict).toBe("LIKELY SAFE");
    expect(res.riskScore).toBeLessThan(25);
  });

  it("16. DOES NOT flag legitimate bank debit alert SMS", () => {
    const res = runRuleEngine(
      "message",
      "Your A/c XX4821 is debited by INR 450.00 on 05-12-26 via UPI Ref 612345678901. Available balance INR 12,430.50."
    );
    expect(res.verdict).toBe("LIKELY SAFE");
    expect(res.riskScore).toBeLessThan(25);
  });

  it("17. DOES NOT flag official government/bank URLs", () => {
    const res = runRuleEngine("url", "https://cybercrime.gov.in");
    expect(res.verdict).toBe("LIKELY SAFE");
    expect(res.riskScore).toBe(0);
  });

  it("18. stacks separate red flags to 85+ SCAM for compound job/task scam", () => {
    const res = runRuleEngine(
      "message",
      "Part time job offer! Work from home and earn Rs 3,000 daily by doing YouTube subscribe and like and earn Telegram tasks. Pay small Rs 999 registration fee to activate VIP payout."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(85);
    expect(res.redFlags.length).toBeGreaterThanOrEqual(3);
    const quotesJoined = res.redFlags.map((r) => r.quote.toLowerCase()).join(" | ");
    expect(quotesJoined).toContain("3,000 daily");
    expect(quotesJoined).toMatch(/youtube subscribe|like and earn|telegram tasks/);
    expect(quotesJoined).toContain("registration fee");
  });

  it("19. stacks separate red flags to 85+ SCAM for VIP investment scam", () => {
    const res = runRuleEngine(
      "message",
      "Join our SEBI-expert VIP trading group today! Guaranteed returns and 100% profit — double your money in 10 days."
    );
    expect(res.verdict).toBe("SCAM");
    expect(res.riskScore).toBeGreaterThanOrEqual(85);
    expect(res.redFlags.length).toBeGreaterThanOrEqual(2);
  });

  it("20. returns null riskScore and clear prompt for screenshot without text offline", () => {
    const res = runRuleEngine("screenshot", "");
    expect(res.riskScore).toBeNull();
    expect(res.screenshotUnreadableOffline).toBe(true);
    expect(res.offlineNotice).toContain(
      "We could not read your screenshot in quick check mode."
    );
  });
});
