import { useEffect, useRef } from "react";

/**
 * Copies text already in a form's fields into React state. The forms are in the
 * prerendered HTML, so a field can be filled without React knowing: a visitor on
 * a slow connection types before the app loads, or the browser restores the
 * fields after Back, which Chrome does between mount and `pageshow`.
 *
 * Pass one state setter per field, in field order, and put the ref on the form.
 */
export function usePrefilledForm(...setters: ((value: string) => void)[]) {
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const read = () => {
      const fields = ref.current?.elements;
      if (fields) setters.forEach((set, i) => set((fields[i] as HTMLInputElement).value));
    };
    read();
    window.addEventListener("pageshow", read);
    return () => window.removeEventListener("pageshow", read);
    // State setters never change, so this only needs to run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ref;
}
