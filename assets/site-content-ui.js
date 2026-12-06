import { getSiteContent } from "./content-store.js";

const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

function renderDestinations(destinations) {
  const lists = document.querySelectorAll("ul.tourly-dd-menu, ul.footer-nav");
  lists.forEach((list) => {
    if (!list.querySelector('a[href*="destination.html?place="]')) return;
    list.replaceChildren(...destinations.map((destination) => {
      const item = make("li");
      const link = make("a", "", destination.title);
      link.href = "destination.html?place=" + encodeURIComponent(destination.id);
      item.append(link);
      return item;
    }));
  });
}

function makeServiceCard(service, carousel) {
  const outer = make("div", carousel ? "swiper-slide" : "col-12 col-sm-6 col-lg-4");
  const card = make("div", "destination-box-items mt-0");
  const imageWrap = make("div", "destination-image");
  const image = make("img");
  image.src = service.image || "";
  image.alt = service.imageAlt || service.title || "";
  image.loading = "lazy";
  image.decoding = "async";
  imageWrap.append(image);
  const body = make("div", "destination-content");
  const heading = make("h3");
  const link = make("a", "", service.title || "");
  link.href = "services.html";
  heading.append(link);
  body.append(heading, make("p", "destination-desc", service.description || ""));
  card.append(imageWrap, body);
  outer.append(card);
  return outer;
}

function renderServices(services) {
  const homeList = document.getElementById("homeServiceCards");
  const allList = document.getElementById("serviceCards");
  if (homeList) {
    homeList.replaceChildren(...services.map((service) => makeServiceCard(service, true)));
    const swiper = homeList.closest(".swiper")?.swiper;
    if (swiper) {
      if (swiper.params.loop && swiper.loopDestroy) swiper.loopDestroy();
      swiper.update();
      if (swiper.params.loop && swiper.loopCreate) swiper.loopCreate();
      swiper.update();
    }
  }
  if (allList) allList.replaceChildren(...services.map((service) => makeServiceCard(service, false)));
}

getSiteContent().then((content) => {
  renderDestinations(content.destinations || []);
  renderServices(content.services || []);
}).catch((error) => console.error("Could not load editable website content.", error));