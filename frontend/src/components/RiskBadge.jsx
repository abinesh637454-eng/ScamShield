// Reusable badge to display ScamShield's rule-based risk level
const RiskBadge = ({ riskLevel }) => {
  if (riskLevel === "HIGH") {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-red-50 text-red-800 border border-red-200">
        HIGH RISK
      </span>
    );
  }

  if (riskLevel === "MEDIUM") {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-amber-50 text-amber-900 border border-amber-300">
        MEDIUM RISK
      </span>
    );
  }

  if (riskLevel === "LOW") {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-50 text-emerald-800 border border-emerald-200">
        LOW RISK
      </span>
    );
  }

  // Older scans saved before Module 2 analysis must not default to LOW
  return (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-stone-100 text-stone-700 border border-stone-300">
      NOT ANALYSED
    </span>
  );
};

export default RiskBadge;
