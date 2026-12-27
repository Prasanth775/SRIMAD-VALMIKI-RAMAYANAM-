export type KshethraLinkType = "official_temple" | "dedicated_info";

export interface SriRamaKshethraItem {
  order: number;
  id: string;
  name: string;
  location: string;
  description: string;
  noteBadge?: string;
  imagePath: string;
  imageAlt: string;
  externalUrl: string;
  linkType: KshethraLinkType;
  buttonLabel: "Visit Temple Website" | "View Temple Details";
}

export interface SriRamaKshethraGroup {
  id: string;
  heading: string;
  countLabel: string;
  temples: SriRamaKshethraItem[];
}

export const SRI_RAMA_KSHETHRA_GROUPS: SriRamaKshethraGroup[] = [
  {
    id: "andhra-pradesh",
    heading: "Andhra Pradesh — 2 Kshethras",
    countLabel: "2 Sacred Kshethras",
    temples: [
      {
        order: 1,
        id: "vontimitta",
        name: "Sri Vontimitta Kodanda Rama Swamy Temple",
        location: "Vontimitta, Kadapa, Andhra Pradesh, India",
        description:
          "Famous for its Vijayanagara architecture and the unique single-stone idols of Rama, Sita and Lakshmana.",
        imagePath: "/images/sri-rama-kshethras/vontimitta.jpg",
        imageAlt:
          "Sri Vontimitta Kodanda Rama Swamy Temple in Vontimitta, Kadapa, Andhra Pradesh",
        externalUrl: "https://gotitalambralu.org/vontimitta/",
        linkType: "dedicated_info",
        buttonLabel: "View Temple Details",
      },
      {
        order: 2,
        id: "ramatheertham",
        name: "Ramatheertham Sri Rama Temple",
        location: "Ramatheertham, Vizianagaram, Andhra Pradesh, India",
        description:
          "Historic hilltop Sri Rama temple atop Bodhikonda with deep religious and historical significance.",
        imagePath: "/images/sri-rama-kshethras/ramatheertham.jpg",
        imageAlt:
          "Ramatheertham Sri Rama Temple hills in Vizianagaram, Andhra Pradesh",
        externalUrl: "https://en.wikipedia.org/wiki/Ramateertham",
        linkType: "dedicated_info",
        buttonLabel: "View Temple Details",
      },
    ],
  },
  {
    id: "telangana",
    heading: "Telangana — 2 Kshethras",
    countLabel: "2 Sacred Kshethras",
    temples: [
      {
        order: 3,
        id: "bhadrachalam",
        name: "Sri Sita Ramachandraswamy Temple",
        location: "Bhadrachalam, Telangana, India",
        description:
          "Famous Sri Rama temple associated with Bhakta Ramadasu and grand Sri Rama Navami celebrations.",
        imagePath: "/images/sri-rama-kshethras/bhadrachalam.jpg",
        imageAlt:
          "Sri Sita Ramachandraswamy Temple in Bhadrachalam, Telangana",
        externalUrl: "https://www.sitaramaswamy.org/",
        linkType: "official_temple",
        buttonLabel: "Visit Temple Website",
      },
      {
        order: 4,
        id: "ammapalli",
        name: "Sri Sita Rama Chandra Swamy Temple",
        location: "Ammapalli, near Hyderabad, Telangana, India",
        description:
          "Historic temple known for traditional stone architecture and its seven-tiered temple tower.",
        imagePath: "/images/sri-rama-kshethras/ammapalli.jpg",
        imageAlt:
          "Sri Sita Rama Chandra Swamy Temple gopuram in Ammapalli, Telangana",
        externalUrl:
          "https://te.wikipedia.org/wiki/%E0%B0%85%E0%B0%AE%E0%B1%8D%E0%B0%AE%E0%B0%AA%E0%B0%B2%E0%B1%8D%E0%B0%B2%E0%B0%BF_%E0%B0%B8%E0%B1%80%E0%B0%A4%E0%B0%BE%E0%B0%B0%E0%B0%BE%E0%B0%AE%E0%B0%9A%E0%B0%82%E0%B0%A6%E0%B1%8D%E0%B0%B0%E0%B0%B8%E0%B1%8D%E0%B0%B5%E0%B0%BE%E0%B0%AE%E0%B0%BF_%E0%B0%86%E0%B0%B2%E0%B0%AF%E0%B0%82",
        linkType: "dedicated_info",
        buttonLabel: "View Temple Details",
      },
    ],
  },
  {
    id: "famous-indian",
    heading: "Famous Indian Kshethras — 5 Temples",
    countLabel: "5 Sacred Temples",
    temples: [
      {
        order: 5,
        id: "ayodhya",
        name: "Shri Ram Janmabhoomi Mandir",
        location: "Ayodhya, Uttar Pradesh, India",
        description:
          "Sacred birthplace of Lord Sri Rama, revered by millions of devotees.",
        imagePath: "/images/sri-rama-kshethras/ayodhya.jpg",
        imageAlt:
          "Shri Ram Janmabhoomi Mandir in Ayodhya, Uttar Pradesh",
        externalUrl: "https://srjbtkshetra.org/",
        linkType: "official_temple",
        buttonLabel: "Visit Temple Website",
      },
      {
        order: 6,
        id: "orchha",
        name: "Ram Raja Mandir",
        location: "Orchha, Madhya Pradesh, India",
        description:
          "Unique temple where Lord Rama is worshipped as the King of Orchha.",
        imagePath: "/images/sri-rama-kshethras/orchha.jpg",
        imageAlt: "Ram Raja Mandir in Orchha, Madhya Pradesh",
        externalUrl: "https://ramrajatemple.mp.gov.in/",
        linkType: "official_temple",
        buttonLabel: "Visit Temple Website",
      },
      {
        order: 7,
        id: "kalaram",
        name: "Kalaram Temple",
        location: "Panchavati, Nashik, Maharashtra, India",
        description:
          "Famous for its black-stone Sri Rama idol and its association with the Panchavati region.",
        imagePath: "/images/sri-rama-kshethras/kalaram.jpg",
        imageAlt:
          "Kalaram Temple in Panchavati, Nashik, Maharashtra",
        externalUrl: "https://shrikalaramsansthannasik.org/",
        linkType: "official_temple",
        buttonLabel: "Visit Temple Website",
      },
      {
        order: 8,
        id: "hampi-kodandarama",
        name: "Kodandarama Temple",
        location: "Hampi, Karnataka, India",
        description:
          "Historic temple associated with the Kishkindha region of the Ramayana.",
        imagePath: "/images/sri-rama-kshethras/hampi-kodandarama.jpg",
        imageAlt: "Kodandarama Temple in Hampi, Karnataka",
        externalUrl: "https://hampi.in/kodandarama-temple",
        linkType: "dedicated_info",
        buttonLabel: "View Temple Details",
      },
      {
        order: 9,
        id: "rameswaram",
        name: "Ramanathaswamy Temple",
        location: "Rameswaram, Tamil Nadu, India",
        description:
          "Sacred Shiva temple associated with Sri Rama worshipping Lord Shiva before his journey to Lanka.",
        noteBadge: "Shiva Temple Associated with Ramayana",
        imagePath: "/images/sri-rama-kshethras/rameswaram.jpg",
        imageAlt:
          "Ramanathaswamy Temple in Rameswaram, Tamil Nadu",
        externalUrl:
          "https://rameswaramramanathar.hrce.tn.gov.in/hrcehome/index_temple.php?tid=35671",
        linkType: "official_temple",
        buttonLabel: "Visit Temple Website",
      },
    ],
  },
  {
    id: "international",
    heading: "International Kshethram — 1 Temple",
    countLabel: "1 Sacred Kshethram",
    temples: [
      {
        order: 10,
        id: "janaki-mandir",
        name: "Janaki Mandir",
        location: "Janakpur, Nepal",
        description:
          "Famous temple dedicated to Goddess Sita, associated with the divine marriage of Sri Rama and Sita.",
        imagePath: "/images/sri-rama-kshethras/janaki-mandir.jpg",
        imageAlt: "Janaki Mandir in Janakpur, Nepal",
        externalUrl: "https://ntb.gov.np/en/janaki-mandir--janakpur--dhanusha",
        linkType: "dedicated_info",
        buttonLabel: "View Temple Details",
      },
    ],
  },
];

export const ALL_SRI_RAMA_KSHETHRAS: SriRamaKshethraItem[] =
  SRI_RAMA_KSHETHRA_GROUPS.flatMap((g) => g.temples);
