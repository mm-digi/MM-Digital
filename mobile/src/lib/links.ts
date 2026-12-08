import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { colors } from "@/lib/theme";

export const CONTACT = {
  email: "info@mm-digi.co.uk",
  phone: "07880601123",
  phoneDisplay: "07880 601123",
  bookCall: "https://mm-digi.co.uk/get-in-touch/#book-a-call",
};

// Website pages (blog posts, case studies) open in an in-app browser, so
// people stay in the app.
export function openPage(url: string) {
  return WebBrowser.openBrowserAsync(url, {
    controlsColor: colors.pink,
    toolbarColor: colors.background,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });
}

export function emailUs(subject = "Enquiry from the MM Digital app") {
  return Linking.openURL(`mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`);
}

export function callUs() {
  return Linking.openURL(`tel:${CONTACT.phone}`);
}
