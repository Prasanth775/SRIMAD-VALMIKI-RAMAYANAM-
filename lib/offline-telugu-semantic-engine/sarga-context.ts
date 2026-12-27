import type { AnalyzedToken, SargaContextState, SyntacticRoleAssignment } from "./types";
import { analyzeVerbToken } from "./verb-analyzer";

/**
 * Module 14: Sarga-level Context Analysis (tracks entities & speaker across verses without copying meanings)
 */
export function updateSargaContext(params: {
  prev: SargaContextState | null;
  kaanda: number;
  sarga: number;
  coordinate: string;
  tokens: AnalyzedToken[];
  roles: SyntacticRoleAssignment;
}): SargaContextState {
  const { prev, kaanda, sarga, coordinate, roles } = params;
  const base: SargaContextState =
    prev && prev.kaanda === kaanda && prev.sarga === sarga
      ? prev
      : {
          kaanda,
          sarga,
          activeSpeaker: null,
          activeListener: null,
          activeActor: null,
          recentEntities: [],
          lastCoordinate: null,
        };

  const vInfo = roles.mainVerb ? analyzeVerbToken(roles.mainVerb) : null;
  const isProperEpicName = (s?: string) =>
    Boolean(s && /^(राम|सीता|लक्ष्मण|भरत|शत्रुघ्न|हनुम|रावण|वाल्मीकि|नारद|दशरथ|वसिष्ठ|विश्वामित्र|सुग्रीव|वालि|लव|कुश|विभीषण|हनुमान्)/.test(s));
  const agentIsEpithet =
    roles.agent?.bestMorph?.pos === "adjective" ||
    roles.agent?.bestMorph?.pos === "participle";
  const namedActor =
    roles.agent &&
    !roles.agent.isPronoun &&
    roles.agent.teMeaning &&
    !agentIsEpithet &&
    (!isProperEpicName(base.activeActor?.sanskrit) || isProperEpicName(roles.agent.normalized))
      ? { sanskrit: roles.agent.normalized, te: roles.agent.teMeaning }
      : base.activeActor;
  const namedObj =
    roles.object && !roles.object.isPronoun && roles.object.teMeaning
      ? { sanskrit: roles.object.normalized, te: roles.object.teMeaning }
      : null;

  const recent = [...(namedActor ? [namedActor] : []), ...(namedObj ? [namedObj] : []), ...base.recentEntities]
    .filter((item, idx, arr) => arr.findIndex((x) => x.te === item.te) === idx)
    .slice(0, 4);

  return {
    kaanda,
    sarga,
    activeSpeaker: vInfo?.isSpeechVerb ? namedActor : base.activeSpeaker,
    activeListener: vInfo?.isSpeechVerb ? namedObj || base.activeListener : base.activeListener,
    activeActor: namedActor,
    recentEntities: recent,
    lastCoordinate: coordinate,
  };
}
