export default function Aurora() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="animate-blob absolute -left-40 -top-40 h-[38rem] w-[38rem] rounded-full opacity-35 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle at 30% 30%, #7c3aed, transparent 65%)",
        }}
      />
      <div
        className="animate-blob absolute -right-32 top-10 h-[34rem] w-[34rem] rounded-full opacity-30 blur-[130px]"
        style={{
          animationDelay: "-7s",
          background:
            "radial-gradient(circle at 60% 40%, #06b6d4, transparent 65%)",
        }}
      />
      <div
        className="animate-blob absolute bottom-[-14rem] left-1/3 h-[32rem] w-[32rem] rounded-full opacity-25 blur-[130px]"
        style={{
          animationDelay: "-14s",
          background:
            "radial-gradient(circle at 50% 50%, #f472b6, transparent 65%)",
        }}
      />
    </div>
  );
}
