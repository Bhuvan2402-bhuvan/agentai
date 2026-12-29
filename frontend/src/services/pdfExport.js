import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Generates and downloads a formal university-style PDF report from a persisted
 * MongoDB Report snapshot. Uses only local client-side generation (no paid APIs).
 */
export function downloadReportPdf(report) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const snap = report.snapshot || {};
  const applicant = snap.applicant || {};
  const pred = snap.prediction || null;
  const sop = snap.sopAnalysis || null;

  // Header band
  doc.setFillColor(20, 40, 75);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("times", "bold");
  doc.setFontSize(18);
  doc.text("AdmitAI — Admission Evaluation Report", 14, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Delivered by YD Solution  |  Guidance Only — Not a Guarantee of Admission", 14, 21);

  let y = 38;
  doc.setTextColor(28, 36, 48);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(report.title || "Admission Evaluation Report", 14, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(78, 89, 104);
  doc.text(
    `Generated: ${new Date(snap.generatedAt || report.createdAt).toLocaleString()}`,
    14,
    y
  );
  y += 5;
  doc.text(
    `Applicant: ${applicant.name || "-"} (${applicant.email || "-"})`,
    14,
    y
  );
  if (applicant.targetMajor || applicant.targetIntake) {
    y += 5;
    doc.text(
      `Target Program: ${applicant.targetMajor || "Not specified"}  |  Intake: ${applicant.targetIntake || "Not specified"}`,
      14,
      y
    );
  }
  y += 8;

  if (pred) {
    doc.setFillColor(248, 246, 241);
    doc.setDrawColor(216, 220, 226);
    doc.rect(14, y, 182, 22, "FD");
    doc.setTextColor(20, 40, 75);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("ESTIMATED CHANCE OF ADMIT", 20, y + 7);
    doc.setFont("times", "bold");
    doc.setFontSize(22);
    doc.text(`${Number(pred.estimatedChancePercent).toFixed(2)}%`, 20, y + 17);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(78, 89, 104);
    doc.text(`Serving Model: ${pred.modelName}`, 95, y + 10);
    doc.text(`Evaluated: ${new Date(pred.createdAt).toLocaleDateString()}`, 95, y + 16);
    y += 28;

    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(104, 115, 130);
    const wrappedDisclaimer = doc.splitTextToSize(pred.disclaimer || "", 182);
    doc.text(wrappedDisclaimer, 14, y);
    y += wrappedDisclaimer.length * 4 + 4;

    const inp = pred.input || {};
    autoTable(doc, {
      startY: y,
      head: [["Input Feature", "Value"]],
      body: [
        ["GRE Score", `${inp.greScore}`],
        ["TOEFL Score", `${inp.toeflScore}`],
        ["University Rating", `${inp.universityRating} / 5`],
        ["SOP Rating", `${inp.sop} / 5`],
        ["LOR Rating", `${inp.lor} / 5`],
        ["CGPA", `${inp.cgpa} / 10`],
        ["Research Experience", inp.research === 1 ? "Yes (1)" : "No (0)"],
      ],
      headStyles: { fillColor: [20, 40, 75] },
      margin: { left: 14, right: 14 },
      styles: { fontSize: 9 },
    });
    y = doc.lastAutoTable.finalY + 8;

    const contribs = pred.shap?.individualContributions || [];
    if (contribs.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["Feature (SHAP Local Explanation)", "Input", "Impact (pp)", "Direction"]],
        body: contribs.map((c) => [
          c.feature,
          String(c.value),
          `${c.impactPercentagePoints >= 0 ? "+" : ""}${c.impactPercentagePoints}`,
          c.direction === "positive" ? "Increases estimate" : "Decreases estimate",
        ]),
        headStyles: { fillColor: [47, 94, 158] },
        margin: { left: 14, right: 14 },
        styles: { fontSize: 8.8 },
      });
      y = doc.lastAutoTable.finalY + 8;
    }
  }

  if (sop) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    doc.setFont("times", "bold");
    doc.setFontSize(12);
    doc.setTextColor(20, 40, 75);
    doc.text("Statement of Purpose Analysis (Advisory)", 14, y);
    y += 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(28, 36, 48);
    doc.text(
      `Draft: ${sop.title || "Untitled"}  |  Advisory Rating: ${sop.advisoryRating} / 5.0  |  Rule Score: ${sop.scoreOutOf100} / 100`,
      14,
      y
    );
    y += 6;

    autoTable(doc, {
      startY: y,
      head: [["Category", "Findings"]],
      body: [
        ["Strengths", (sop.strengths || []).join("\n") || "-"],
        ["Weaknesses", (sop.weaknesses || []).join("\n") || "-"],
        ["Suggestions", (sop.suggestions || []).join("\n") || "-"],
      ],
      headStyles: { fillColor: [20, 40, 75] },
      margin: { left: 14, right: 14 },
      styles: { fontSize: 8.8, cellPadding: 3 },
      columnStyles: { 0: { cellWidth: 34, fontStyle: "bold" } },
    });
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.text(`AdmitAI — Page ${i} of ${pageCount}`, 14, 290);
    doc.text("Not a calibrated probability or guarantee of admission.", 196, 290, {
      align: "right",
    });
  }

  const safeName = (report.title || "admitai-report")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`${safeName || "admitai-report"}.pdf`);
}
