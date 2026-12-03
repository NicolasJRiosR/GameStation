// Juegos de ejemplo para probar pósteres con paleta extraída automáticamente de cada imagen.
// No se definen accentColor ni textColor: App.jsx calcula esos valores al cargar cada portada.
const games = [
  {
    id: "gta-vi",
    title: "Grand Theft Auto VI",
    displayTitle: "GRAND THEFT AUTO VI",
    studio: "Rockstar Games",
    platform: "PlayStation 5",
    genre: "Acción",
    status: "Disponible",
    tag: "WELCOME TO LEONIDA",
    description: "Una nueva historia criminal en Leonida. El póster toma sus colores directamente de la ilustración del juego.",
    coverImage: "https://www.igrandtheftauto.com/content/images/xxl/gta-vi-key-3840x2160.jpg",
    backdrop: "https://www.igrandtheftauto.com/content/images/xxl/gta-vi-key-3840x2160.jpg",
    gallery: []
  },
  {
    id: "call-of-duty-black-ops-ii",
    title: "Call of Duty: Black Ops II",
    displayTitle: "BLACK OPS II",
    studio: "Treyarch",
    platform: "PlayStation 3",
    genre: "Disparos",
    status: "Disponible",
    tag: "CAMPAIGN · MULTIPLAYER · ZOMBIES",
    description: "Acción militar, campaña, multijugador y Zombis. La paleta se obtiene de la portada cargada.",
    coverImage: "https://store-images.s-microsoft.com/image/apps.12697.13602362942223916.6968e11e-43c0-4f9f-8d28-ee5ede6f547e.ca8e959d-4527-49a9-9ddb-944e51620cd8",
    backdrop: "https://store-images.s-microsoft.com/image/apps.12697.13602362942223916.6968e11e-43c0-4f9f-8d28-ee5ede6f547e.ca8e959d-4527-49a9-9ddb-944e51620cd8",
    gallery: []
  },
  {
    id: "super-smash-bros-ultimate",
    title: "Super Smash Bros. Ultimate",
    displayTitle: "SUPER SMASH BROS. ULTIMATE",
    studio: "Nintendo",
    platform: "Nintendo Switch",
    genre: "Acción",
    status: "Disponible",
    tag: "EVERYONE IS HERE",
    description: "Personajes de distintas sagas se reúnen en combates llenos de energía y color.",
    coverImage: "https://metro.co.uk/wp-content/uploads/2018/06/screenshot_16.jpg?quality=90&strip=all",
    backdrop: "https://metro.co.uk/wp-content/uploads/2018/06/screenshot_16.jpg?quality=90&strip=all",
    gallery: []
  },
  {
    id: "street-fighter-6",
    title: "Street Fighter 6",
    displayTitle: "STREET FIGHTER 6",
    studio: "Capcom",
    platform: "PlayStation 5",
    genre: "Lucha",
    status: "Disponible",
    tag: "HERE COMES A NEW CHALLENGER",
    description: "Combates, personajes icónicos y una identidad visual llena de energía y color.",
    coverImage: "https://myhotposters.com/cdn/shop/products/mL6749_1024x1024.jpg?v=1685371198",
    backdrop: "https://myhotposters.com/cdn/shop/products/mL6749_1024x1024.jpg?v=1685371198",
    gallery: []
  },
  {
    id: "mario-kart-8-deluxe",
    title: "Mario Kart 8 Deluxe",
    displayTitle: "MARIO KART 8 DELUXE",
    studio: "Nintendo",
    platform: "Nintendo Switch",
    genre: "Carreras",
    status: "Disponible",
    tag: "RACE YOUR FRIENDS",
    description: "Carreras frenéticas, circuitos llenos de color y diversión para competir con amigos.",
    coverImage: "https://cdn.lesnumeriques.com/optim/produits/0/38801/mario-kart-8-deluxe_5c04787028136e28__1200_1200__overflow.jpg",
    backdrop: "https://cdn.lesnumeriques.com/optim/produits/0/38801/mario-kart-8-deluxe_5c04787028136e28__1200_1200__overflow.jpg",
    gallery: []
  },
  {
    id: "fortnite",
    title: "Fortnite",
    displayTitle: "FORTNITE",
    studio: "Epic Games",
    platform: "Multiplataforma",
    genre: "Acción",
    status: "Disponible",
    tag: "DROP IN · STAND OUT",
    description: "Un universo cambiante de partidas, eventos y estilos visuales. Sus colores se calculan desde la imagen.",
    coverImage: "https://gaming-cdn.com/images/products/2500/orig-fallback-v1/fortnite-pc-epic-games-cover.jpg?v=1759399279",
    backdrop: "https://gaming-cdn.com/images/products/2500/orig-fallback-v1/fortnite-pc-epic-games-cover.jpg?v=1759399279",
    gallery: []
  }
];

export default games;
