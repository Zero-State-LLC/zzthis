// [MICHAEL 2026-12-07] The zzAIN page. "zz-agency" is always written with its
// prefix, because "agency" alone reads as a government organization.

export const zzainHero = {
  eyebrow: "zzAIN · zz AI Network",
  title: "From Identification to Agency.",
  positioning: "Agency-Centric Computing. Amplification of Human Agency.",
  story: {
    before:
      "A generator goes down. The technician who finds it writes a short code: ",
    code: "zz-repair-generator-zz",
    after:
      ". That code opens a zz-agency, one continuing place where the right people, AIs and systems work the repair until it is done.",
  },
  bridge:
    "zzThis lets people name things. zzAIN lets authorized people name what needs doing, and bring the organization's resources to it.",
  action: { label: "See how it works", path: "zzain#how" },
  image: {
    src: "images/zzain/generator-repair.webp",
    width: 1600,
    height: 752,
    alt: "Two hands hold a rugged tablet in front of a large green generator with a plate that reads zz-generator-12-zz. On the zzAIN screen, the generator is outlined in orange and labeled zz-repair-generator-zz.",
  },
  imageLabel: "Concept illustration",
};

// [MICHAEL 2026-12-09] The strategic imperative: approved wording, placed
// directly after the hero. Em dashes became a colon and commas (build rule).
export const imperative = {
  eyebrow: "The strategic imperative",
  heading:
    "What kind of AI will be your organization's AI, and what will be your relationship with it?",
  lead: "Developing, controlling and leveraging its own AI, data and accumulated intelligence is becoming one of an organization's most critical strategic imperatives: for competitiveness, innovation, resilience and survival.",
  answer: "zzAIN is our architectural answer.",
  text: [
    "Through our patent-pending naming methodology and patent-pending digital agency architecture, we are pioneering a new approach to deploying, governing and mobilizing private, customized and organization-controlled AI, from the enterprise to the edge.",
    "Our concept of independently addressable zz‑agencies introduces a new channel for problem resolution and opportunity collaboration, designed for greater efficiency and adaptability in the AI-first era.",
    "Complementing existing enterprise systems and conventional workflows, zz‑agencies bring together individual initiative, organizational authority, intelligence and resources, along with the capabilities of third-party service providers, suppliers and business partners, amplifying what both the individual and the organization can initiate and accomplish.",
  ],
  notice:
    "Patent pending: zzThis naming methodology and zzAIN digital agency architecture.",
} as const;

// [MICHAEL 2026-12-08] Prompt 52D. AI is a multiplier: a zz-agency can exist
// without it.
export const explainer = {
  heading: "What zzAIN adds",
  tagline: "Its own name. Its own space. Its own purpose. You in control.",
  terms: [
    {
      icon: "name",
      title: "Name it",
      tag: "zz-code",
      text: "Human-readable, human-writable and machine-recognizable. On a physical object or entirely digital.",
    },
    {
      icon: "space",
      title: "Give it a space",
      tag: "zz-container / zzPage",
      text: "Its own dedicated, neutral space, where authorized people, AIs, applications and services contribute toward the purpose.",
    },
    {
      icon: "owner",
      title: "Own it. Direct it.",
      tag: "Creator-directed",
      text: "The creator, whether employee, frontline worker or even authorized AI, sets the purpose, directs the work and monitors progress, within the organization's authority.",
    },
  ],
  result: {
    title: "zz-agency",
    tag: "Work with its own address",
    text: "A continuing, independently addressable, governed digital undertaking, with a purpose, an owner, rules and a status.",
  },
  ai: {
    title: "\u00d7 AI",
    lead: "Multiplies what you can accomplish.",
    text: "Discover resources, coordinate participants and pursue authorized actions. A zz-agency works without AI. With AI, it does far more.",
  },
  opening: {
    heading: "A name that opens its own space",
    name: "repair-generator",
    space: "zz-container",
    sub: "Purpose, rules, context and progress, seen through its zzPage",
    participants: ["Creator / Owner", "People", "AIs", "Systems"],
  },
  text: [
    "The zz-code gives the undertaking an identity. The zz-container gives it a place to exist and operate. The creator gives it purpose and direction. AI expands its capacity to accomplish that purpose.",
    "Unlike work confined to a single application, a zz-agency provides a dedicated space where independently governed participants can collaborate while keeping their own authority, policies and systems.",
  ],
} as const;

export const evolution = {
  heading: "From naming things to naming what needs doing",
  text: [
    "zzThis began with a marker and a strip of tape. Like a barcode, a zz-code can be assigned from the top down. The gap we found is at the edge: the person who encounters something can name it and bring it up to the organization.",
    "zzAIN lets the same person name something that needs doing. The code no longer has to point at an object, or exist physically at all. It can start on a physical ticket or entirely on a screen.",
  ],
  figureAlt:
    "Two panels. zzThis, name the thing: a generator marked zz-generator-12-zz connects directly to people, ERP and CRM, logistics and services. zzAIN, name what needs doing: a physical repair ticket, zz-repair-generator-zz, and a digital purchase order exception, zz-resolve-order-zz, each open their own zz-agency with an attached zz-container, which connects to the same network. The direct channel stays available.",
};

export interface ZzainTable {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}

export const channelTable: ZzainTable = {
  caption: "Identification and zz-agency compared",
  columns: ["", "Identification", "zz-agency"],
  rows: [
    ["What it names", "An object", "An undertaking"],
    [
      "What it opens",
      "Its records and connected systems",
      "Continuing, governed coordination",
    ],
    [
      "What you do",
      "Create a label, publish it, update it",
      "Own, direct, share and track a purpose",
    ],
    ["Example", "zz-generator-12-zz", "zz-repair-generator-zz"],
  ],
};

export const how = {
  heading: "How a zz-agency works",
  steps: [
    {
      title: "Identify",
      text: "Start from a marked object, a document, a record or an idea. No physical label is required.",
    },
    {
      title: "Initiate",
      text: "Name the purpose. The zz-agency opens with you as its owner, within the authority your organization sets. When more is needed, it escalates to the right decision-maker.",
    },
    {
      title: "Coordinate",
      text: "Its zz-container, a fuller form of the zzPage, is a neutral space. Participants contribute and keep their own systems, data and authority.",
    },
    {
      title: "Accomplish",
      text: "AIs work the problem first. You follow and direct on the zzPage. The zz-agency closes when its purpose is met.",
    },
  ],
  // [MICHAEL 2026-12-09] Ownership never means working outside governance.
  governance: {
    lead: "Initiative at the edge. Governance throughout.",
    text: "The organization sets the boundaries, resources and delegated authority. Within them, the creator initiates, directs and monitors the work. The aim is not to work around governance, but to make the authority an organization already grants more usable by its people.",
  },
  hosting:
    "Host it where the work needs it: the organization's own servers, a local network with local AI, the cloud, or with us.",
  compareHeading: "What makes it different",
};

export const differenceTable: ZzainTable = {
  caption: "How a zz-agency differs from familiar tools",
  columns: ["Compared with", "What that is", "What the zz-agency adds"],
  rows: [
    [
      "Identifier",
      "Points to something.",
      "A goal, an owner and a point at which it is done.",
    ],
    [
      "Ticket",
      "A row in one organization's system, usually handed to a queue.",
      "Its own address between systems. The creator remains the owner after others join.",
    ],
    [
      "Workflow",
      "A path defined in advance.",
      "A purpose and its limits. The path can be worked out as participants respond.",
    ],
    [
      "AI agent",
      "A worker.",
      "The work itself. Agents can join, leave or be replaced while it continues.",
    ],
  ],
};

export const coordination = {
  heading: "AI-first coordination",
  lead: "Every organization keeps its own AI, and its own rules.",
  text: [
    "zzAIN does not need to reach inside everyone's systems. Its AI talks to the AI that represents inventory, logistics or a supplier. Each representative stays under its own organization's rules and uses its own systems, APIs and tools internally. Within the authority each organization grants, the AIs are the first to find options, negotiate and resolve. People set the limits and step in where they choose.",
    "We are not replacing APIs or conventional software. AI-to-AI coordination becomes the interface between independently governed participants. Open protocols such as Agent2Agent (A2A) let AI agents talk. zzAIN gives them a shared, human-started purpose to talk about, under a named owner.",
  ],
  figureAlt:
    "The creator and owner directs a zz-agency, zz-repair-generator-zz, through its zzPage. Inside the zz-container, the zzAIN AI communicates with the AI representatives of inventory, logistics and an approved supplier. Each representative reaches only its own organization's systems, under its own rules. The organization sets and delegates the authority, and approves where required.",
};

// [MICHAEL 2026-12-09] Prompt 52E: a governed space for AI, and reusable
// zz-macros. These describe the design; status is in "vision" below.
export const governedAi = {
  heading: "A governed space for AI",
  lead: "Explore and deploy AI around a purpose, within set boundaries.",
  text: [
    "zzAIN is designed to give organizations a purpose-specific environment in which to explore and deploy AI within defined authority, resource and security boundaries. Rather than giving AI unrestricted access to organizational systems, each zz-agency can operate within its own governed context: its purpose, participants, available capabilities, policies and approval requirements.",
    "The AI reasons, discovers, coordinates and proposes. Conventional software enforces permissions, validates consequential actions and asks for approval when a step needs more authority. The goal is the most productive use of AI, within authorized boundaries.",
  ],
  flowLabel: "How an AI step is governed",
  flow: [
    {
      title: "Governed context",
      text: "Purpose · participants · capabilities · policies",
    },
    {
      title: "AI",
      text: "Reasons, discovers, coordinates and proposes the next step.",
      accent: true,
    },
    {
      title: "Software checks",
      text: "Permissions and validation, before anything consequential happens.",
    },
    {
      title: "Outcome",
      list: [
        "Allowed: it proceeds",
        "Needs more authority: it escalates",
        "Not permitted: it stops and is recorded",
      ],
    },
  ],
};

export const buildOnce = {
  heading: "Build once. Empower many.",
  text: [
    "An internal or authorized third-party developer can create a reusable software capability, a zz-macro, that other authorized users can employ through their own zz-agencies. AI can help discover and combine these approved capabilities, so frontline personnel can address new situations without writing software themselves.",
    "One developer can multiply the capabilities of many employees and frontline personnel. Each person acts within the authority the organization grants.",
  ],
  flowLabel: "From one developer to many zz-agencies",
  listLabel: "Example capabilities",
  flow: [
    {
      title: "Worker-coders and third-party developers",
      text: "Build a reusable capability once.",
    },
    {
      title: "Governed library of zz-macros",
      list: [
        "Find a replacement part",
        "Check inventory",
        "Compare records",
        "Generate a report",
        "Request approval",
        "Notify a participant",
      ],
    },
    {
      title: "Many zz-agencies",
      text: "Each directed by its creator. AI composes the approved capabilities it needs.",
      codes: [
        "zz-repair-generator-zz",
        "zz-resolve-order-zz",
        "zz-resolve-shortage-zz",
      ],
      accent: true,
    },
    {
      title: "Authorized systems",
      text: "Enterprise systems and the AI representatives of other organizations.",
    },
  ],
};

export const zzainArchitecture = {
  heading: "Three foundations, plus blockchain",
  figureAlt:
    "A physical or digital start leads to a zz-code. The MVP focus is the zz-agency channel: a creator-directed zz-agency with its zz-container and zzPage, then AI-first orchestration with authorized people, external AI representatives, enterprise systems and services. A direct identification channel and a witness ledger are optional paths.",
  items: [
    {
      title: "A new naming solution",
      text: "A zz-code people can write, read and say, and machines can recognize.",
    },
    {
      title: "Agency at the edge",
      text: "A zz-agency its creator can initiate, direct and monitor.",
    },
    {
      title: "AI-first coordination",
      text: "AIs that represent their own organizations, working with people and applications.",
    },
    {
      title: "Verifiable collaboration",
      text: "An optional witness ledger for selected, authorized commitments. Users never manage the blockchain.",
    },
  ],
};

// [MICHAEL 2026-12-09] Modularity: the zz-agency persists; capabilities change.
export const modularity = {
  lead: "AI-first. Creator-directed. Independently governed. Modular and interoperable.",
  heading: "Modularity and interoperability by design",
  text: "A zz-agency is designed to persist independently of the AI agents, applications and software capabilities that serve it. Our architecture is designed around documented interfaces, open standards and reusable capabilities, allowing organizations and authorized third-party developers to extend the system without unnecessary vendor dependence.",
  items: [
    {
      title: "Continuity",
      text: "The undertaking's purpose, identity, context, evidence, commitments and history.",
    },
    {
      title: "Authority",
      text: "The delegated permissions of the creator and each participating organization.",
    },
    {
      title: "Capability",
      text: "The people, AI agents, applications, services and zz-macros that help accomplish the purpose.",
    },
  ],
  swap: "Swap a capability, and the zz-agency keeps its identity, history and governance.",
};

export const applicationsTable: ZzainTable = {
  caption: "Public sector and commercial examples",
  columns: ["", "Solve a problem", "Pursue an opportunity"],
  rows: [
    [
      "Government and public sector",
      "Get generator 12 repaired. Trace a requisition that has stalled.",
      "Find unused equipment at a nearby site. Improve a maintenance step that keeps failing.",
    ],
    [
      "Commercial",
      "Resolve a purchase order mismatch. Recover a late delivery.",
      "Qualify a second supplier. Organize a product trial across departments.",
    ],
  ],
};

export const uses = {
  heading: "Problems to solve. Opportunities to pursue.",
  examplesLabel: "More examples:",
  examples: [
    "zz-find-part-zz",
    "zz-check-inventory-zz",
    "zz-resolve-order-zz",
    "zz-resolve-shortage-zz",
    "zz-improve-process-zz",
    "zz-improve-sustainment-zz",
    "zz-develop-opportunity-zz",
  ],
};

export const vision = {
  heading: "Where it stands, and where it is going",
  status: [
    {
      title: "Working",
      text: "Our proof of concept reads handwritten zz-codes with a phone camera and opens their links.",
    },
    {
      title: "In development",
      text: "The first zz-agency prototype, with its zz-container and zzPage.",
    },
    {
      title: "Vision",
      text: "AI representatives of independent organizations coordinating at scale, with the witness ledger where it adds value.",
    },
  ],
  next: "Next to demonstrate: integration by a third party using our documentation alone, reusable capabilities, agency persistence and creator direction, governed AI participation, and A2A interoperability.",
  text: "zzAIN is our proposed architecture for extending those capabilities to the organization and its people, from the top down and from the edges.",
  purpose: "Our purpose: the amplification of human agency.",
};
