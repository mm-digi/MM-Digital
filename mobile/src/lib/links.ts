import { Linking } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { colors } from "@/lib/theme";

export const CONTACT = {
  email: "info@mm-digi.co.uk",
  phone: "07880601123",
  phoneDisplay: "07880 601123",
  bookCall: "https://mm-digi.co.uk/get-in-touch/#book-a-call",
  privacy: "https://mm-digi.co.uk/privacy-policy/",
};

// MM Digital pages (blog posts, case studies) open inside the app, in the
// website's own mobile layout (see app/page.tsx). Anything else, such as a
// client's website or the booking page, opens in the in-app browser.
export function openPage(url: string, back = "Back") {
  if (/^https:\/\/(www\.)?mm-digi\.co\.uk\//.test(url) && !url.includes("#book-a-call")) {
    router.push({ pathname: "/page", params: { url, back } });
    return;
  }
  return WebBrowser.openBrowserAsync(url, {
    controlsColor: colors.pink,
    toolbarColor: colors.background,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });
}

// Apple asks for the privacy policy to be reachable from inside the app.
export function openPrivacyPolicy() {
  return openPage(CONTACT.privacy, "Back");
}

export function emailUs(subject = "Enquiry from the MM Digital app") {
  return Linking.openURL(`mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`);
}

export function callUs() {
  return Linking.openURL(`tel:${CONTACT.phone}`);
}
