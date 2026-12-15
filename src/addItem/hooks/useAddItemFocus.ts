import { useCallback, useLayoutEffect, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";

/** Controller callbacks change with each edit; only navigation should end the draft session. */
export function useAddItemFocus(onFocus: () => void, onBlur: () => void) {
  const handlers = useRef({ onFocus, onBlur });
  useLayoutEffect(() => { handlers.current = { onFocus, onBlur }; }, [onFocus, onBlur]);
  useFocusEffect(useCallback(() => {
    handlers.current.onFocus();
    return () => handlers.current.onBlur();
  }, []));
}
