import { createContext, useContext, useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { isLocale, createLocalePreference, type Locale } from "@dineflow/shared";
const LocaleContext = createContext<{ locale: Locale; changeLocale(locale: Locale): void }>({
  locale: "fa-AF", changeLocale: () => {}
});
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("fa-AF");
  const preference=useRef(createLocalePreference(value=>SecureStore.setItemAsync("dineflow-preferred-locale",value))).current;
  useEffect(() => {
    let active=true;
    SecureStore.getItemAsync("dineflow-preferred-locale").then((saved) => {
      if (active&&preference.mayHydrate()&&isLocale(saved)) setLocale(saved);
    }).catch(() => {});
    return()=>{active=false;};
  }, [preference]);
  const changeLocale = (value: Locale) => {
    setLocale(value);
    void preference.choose(value).catch(()=>{});
  };
  return <LocaleContext.Provider value={{ locale, changeLocale }}>{children}</LocaleContext.Provider>;
}
export function useLocale() { return useContext(LocaleContext); }
