import { useEffect, useState } from "react";
import { fetchHealth } from "../services/privacyxApi.js";

export function useHealth() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth({ status: "offline" });
      });
    return () => {
      active = false;
    };
  }, []);

  return health;
}
