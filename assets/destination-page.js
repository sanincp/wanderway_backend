import { getSiteContent } from "./content-store.js";

const setText = (selector, value) => {
  const element = document.querySelector(selector);
  if (element) element.textContent = value || "";
};

function setImages(selector, images) {
  const elements = [...document.querySelectorAll(selector)];
  elements.forEach((image, index) => {
    const item = images[index];
    const parent = image.closest(".swiper-slide, .col-12");
    if (!item || !item.src) {
      if (parent) parent.remove();
      else image.remove();
      return;
    }
    image.src = item.src;
    image.alt = item.alt || "";
  });
}

async function loadDestination() {
  try {
    const content = await getSiteContent();
    const requestedId = new URLSearchParams(window.location.search).get("place");
    const destination = (content.destinations || []).find((item) => item.id === requestedId);
    if (!destination) {
      setText("#destinationPageTitle", "Destination not found");
      setText("#destinationBreadcrumbTitle", "Destination not found");
      setText("#destinationOverviewTitle", "This destination is no longer available");
      setText("#destinationOverviewParagraph1", "Please return to the home page to explore our current destinations.");
      const second = document.querySelector("#destinationOverviewParagraph2");
      if (second) second.remove();
      const featuresTitle = document.querySelector("#destinationFeaturesTitle");
      const featureList = document.querySelector("#destinationFeaturesList");
      if (featuresTitle) featuresTitle.remove();
      if (featureList) featureList.remove();
      document.querySelectorAll("[data-destination-hero], [data-destination-support]").forEach((image) => image.closest(".col-12")?.remove());
      return;
    }

    document.title = destination.title + " | Wanderway Tours & Travels LLP";
    setText("#destinationPageTitle", destination.title);
    setText("#destinationBreadcrumbTitle", destination.title);
    setText("#destinationOverviewTitle", destination.overviewHeading);
    setText("#destinationOverviewParagraph1", (destination.overview || [])[0]);
    setText("#destinationOverviewParagraph2", (destination.overview || [])[1]);
    setText("#destinationFeaturesTitle", destination.featureHeading);

    const breadcrumb = document.querySelector(".breadcrumb-section");
    const hero = destination.images?.hero || [];
    if (breadcrumb && hero[0]?.src) breadcrumb.style.backgroundImage = 'url("' + hero[0].src.replaceAll('"', "%22") + '")';
    setImages("[data-destination-hero]", hero);
    setImages("[data-destination-support]", destination.images?.supporting || []);

    const featureList = document.querySelector("#destinationFeaturesList");
    if (featureList) {
      const icon = featureList.querySelector("svg");
      featureList.replaceChildren(...(destination.features || []).map((feature) => {
        const item = document.createElement("li");
        if (icon) item.append(icon.cloneNode(true));
        item.append(document.createTextNode(feature));
        return item;
      }));
    }

    const swiperElement = document.getElementById("destinationDetailsSwiper");
    const swiper = swiperElement?.swiper;
    if (swiper) {
      if (swiper.params.loop && swiper.loopDestroy) swiper.loopDestroy();
      swiper.update();
      if (swiper.params.loop && swiper.loopCreate) swiper.loopCreate();
      swiper.update();
    }
  } catch (error) {
    console.error("Unable to load destination content.", error);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadDestination, { once: true });
} else {
  loadDestination();
}