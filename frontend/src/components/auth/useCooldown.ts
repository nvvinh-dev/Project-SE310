import { useEffect, useState } from "react";

// D54: tính theo thời điểm kết thúc để không đếm sai khi trình duyệt ẩn tab.
export function useCooldown() {
  const [seconds, setSeconds] = useState(0);
  const [deadline, setDeadline] = useState(0);

  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  function start() {
    setDeadline(Date.now() + 60_000);
    setSeconds(60);
  }

  return { seconds, start };
}
