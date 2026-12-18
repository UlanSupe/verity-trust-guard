// One entry per scene: its voiceover file and the exact words spoken (used for captions).
export const SCENES = [
  { id: 'hook', vo: 'vo01', text: 'Nine a.m. Finance cuts the refund window from thirty days to fourteen. By noon, the sales FAQ still says thirty... and a customer has just been promised thirty days. In writing.', pad: 0.4 },
  { id: 'problem', vo: 'vo02', text: 'The new number lives in one place. The old one lives everywhere else: FAQs, support macros, handbooks... and the replies your customers already have.', pad: 0.3 },
  { id: 'title', vo: 'vo03', text: 'This is Verity. One approved answer for every fact your teams repeat.', pad: 0.9 },
  { id: 'registry', vo: 'vo04', text: 'It starts with one page: the fact registry. Each team owns its rows: the value, the owner, and the date it takes effect. To change a fact, Finance adds a row with a date. Verity does the rest.', pad: 0.4 },
  { id: 'stale', vo: 'vo05', text: 'Verity reads every page in the space. The sales FAQ still says thirty days, and a twenty percent discount. The registry always wins, even when the copy was edited later. So the FAQ drops to sixty-five, and agents are told: caution.', pad: 0.4 },
  { id: 'health', vo: 'vo06', text: 'Verity Health shows the whole space at a glance: every page that disagrees with the registry, which number is right, and who to ask.', pad: 0.3 },
  { id: 'recall', vo: 'vo07', text: 'Now the part nobody else does. Verity finds the replies your customers already got with the old number. Sent after the change? Correct it. The draft is ready, and a person sends it. And a reply about how long refunds take to process... is left alone.', pad: 0.6 },
  { id: 'fix', vo: 'vo08', text: 'Fixing the page takes one click. Before, after, and the source. Apply writes it as you, right in the page history... and the FAQ is trusted again.', pad: 0.5 },
  { id: 'deal', vo: 'vo13', text: 'And the next wrong promise is stopped before it goes out. A rep writes: Pro at thirty-nine dollars a month. Verity does the math: twenty point four percent off list, over the fifteen percent cap. And if someone quietly raises the cap, without Sales Ops signing off? Jira still holds the deal at the approved number.', pad: 0.5 },
  { id: 'everywhere', vo: 'vo14', text: 'Every work item gets the same check. A support ticket promises thirty days? Verity comments in seconds: fourteen days, owner Finance... and the reason why. Decided in a meeting? One click turns the notes into a dated registry row, reason attached. And Ask Verity opens Rovo on that very ticket.', pad: 0.4 },
  { id: 'holdup', vo: 'vo15', text: 'So what is holding up the work? Verity Health ranks every disputed fact by the open tickets waiting on it. The refund window is holding up eight... and it names the person to ask. No registry row yet? Verity checks the ticket against what your pages agree on: sixty days notice, but the handbook says thirty. One click adds it to the registry.', pad: 0.4 },
  { id: 'rovo', vo: 'vo09', text: "Then ask the Verity agent in Rovo: what's our refund window? Fourteen days, approved by Finance. And the sales FAQ is flagged as out of date, with its trust score.", pad: 0.5 },
  { id: 'agents', vo: 'vo10', text: 'Changes can be scheduled. The Premium SLA drops to two hours next month, and agents are warned before the day. Six MCP tools give Claude Code, or any agent, the same approved answer.', pad: 0.4 },
  { id: 'proof', vo: 'vo11', text: 'Zero false conflicts on 5,933 real pages. Tested on a brand-new site. No data leaves Atlassian. No LLM calls. Runs on Atlassian.', pad: 0.5 },
  { id: 'outro', vo: 'vo12', text: 'Verity. One approved answer, everywhere your teams repeat it.', pad: 2.6 },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

export const FPS = 30;
export const LEAD = 10; // frames before the voice starts in each scene
export const T = 14; // transition length in frames
