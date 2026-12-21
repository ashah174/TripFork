import { useEffect } from "react";

// For pages opened from the footer, which would otherwise start at the bottom.
export function useScrollToTop() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
}
