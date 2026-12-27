export type TeluguSemanticStatus =
  | "HIGH_CONFIDENCE"
  | "MEDIUM_CONFIDENCE"
  | "LOW_CONFIDENCE"
  | "APPROXIMATE";

export type TeluguOutputType =
  | "EXACT_SEMANTIC"
  | "THEMATIC"
  | "PARTIAL"
  | "UNRECOVERABLE";

export type ClauseMood =
  | "DIALOGUE"
  | "QUESTION"
  | "COMMAND_REQUEST"
  | "BLESSING_CURSE"
  | "NEGATED_STATEMENT"
  | "NARRATIVE_ACTION"
  | "DESCRIPTIVE"
  | "UNDETERMINED";

export interface RawKandaRow {
  kaanda?: number | string;
  sarg?: number;
  shloka?: number;
  text?: string;
}

export interface ValidatedShlokaInput {
  kaanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
}

export interface CorpusValidationSummary {
  totalRawRows: number;
  totalUniqueCoordinates: number;
  duplicateCoordinateCount: number;
  missingOrInvalidRows: number;
  unicodeNormalizedCount: number;
  perKanda: Record<
    string,
    {
      kandaName: string;
      rawRows: number;
      uniqueCoordinates: number;
      duplicateRows: number;
    }
  >;
}

export interface SandhiSplitResult {
  original: string;
  parts: string[];
  sandhiType: "none" | "visarga" | "vowel" | "avagraha" | "anusvara";
  confidence: number;
  alternatives?: Array<{ parts: string[]; sandhiType: SandhiSplitResult["sandhiType"]; confidence: number }>;
}

export interface SamasaAnalysisResult {
  original: string;
  isCompound: boolean;
  samasaType: "none" | "tatpurusha" | "karmadharaya" | "bahuvrihi" | "dvandva" | "dvigu" | "avyayibhava";
  components: string[];
  teMeaning: string | null;
  enMeaning?: string | null;
  confidence: number;
}

export interface MorphFeature {
  stem: string;
  pos: "noun" | "verb" | "participle" | "pronoun" | "indeclinable" | "adjective";
  vibhakti?: number; // 1..8
  karaka?: string;
  number?: "singular" | "dual" | "plural" | "unspecified";
  gender?: "masculine" | "feminine" | "neuter" | "unspecified";
  dhatu?: string;
  lakara?: string;
  person?: "1st" | "2nd" | "3rd";
  teMeaning?: string;
  enMeaning?: string;
  confidence: number;
  rule: string;
}

export type LexicalEvidenceLevel =
  | "VERIFIED_LOCAL"
  | "STRONG_CORPUS_INFERENCE"
  | "WEAK_INFERENCE"
  | "UNRESOLVED";

export type RoleProvenance = "current_verse" | "context_disambiguated" | "none";

export interface ReconstructedClause {
  clauseIndex: number;
  clauseType: "main" | "subordinate_participle" | "infinitive" | "obligation" | "causative" | "secondary_finite";
  sanskritTokens: string[];
  subjectEn: string | null;
  subjectTe: string | null;
  subjectProvenance: RoleProvenance;
  actionEn: string | null;
  actionTe: string | null;
  actionProvenance: RoleProvenance;
  objectEn: string | null;
  objectTe: string | null;
  objectProvenance: RoleProvenance;
  negated: boolean;
  confidence: number;
}

export interface AnalyzedToken {
  surface: string;
  normalized: string;
  sandhi: SandhiSplitResult;
  samasa: SamasaAnalysisResult;
  morph: MorphFeature[];
  bestMorph: MorphFeature | null;
  teMeaning: string | null;
  enMeaning?: string | null;
  evidenceLevel?: LexicalEvidenceLevel;
  latticeScore?: number;
  isKnown: boolean;
  isNegation: boolean;
  isInterrogative: boolean;
  isPronoun: boolean;
}

export interface SyntacticRoleAssignment {
  subject: AnalyzedToken | null;
  object: AnalyzedToken | null;
  participleObject: AnalyzedToken | null;
  agent: AnalyzedToken | null;
  recipient: AnalyzedToken | null;
  location: AnalyzedToken | null;
  time: AnalyzedToken | null;
  mainVerb: AnalyzedToken | null;
  participles: AnalyzedToken[];
  modifiers: AnalyzedToken[];
  instrument?: AnalyzedToken | null;
  ablative?: AnalyzedToken | null;
  vocatives?: AnalyzedToken[];
  genitives?: AnalyzedToken[];
  secondaryVerbs?: AnalyzedToken[];
  hasUnresolvedNominative: boolean;
  nominativeCount: number;
}

export interface SargaContextState {
  kaanda: number;
  sarga: number;
  activeSpeaker: { sanskrit: string; te: string } | null;
  activeListener: { sanskrit: string; te: string } | null;
  activeActor: { sanskrit: string; te: string } | null;
  recentEntities: Array<{ sanskrit: string; te: string }>;
  lastCoordinate: string | null;
}

export interface ClauseRelation {
  fromClauseIndex: number;
  toClauseIndex: number;
  relationType: "participial_sequence" | "conditional" | "causal" | "relative_correlative" | "coordination";
  evidenceToken: string;
}

export interface ClauseDependencyGraph {
  clauses: ReconstructedClause[];
  relations: ClauseRelation[];
}

export interface ReconstructedMeaning {
  mood: ClauseMood;
  actorTe: string | null;
  listenerTe: string | null;
  objectTe: string | null;
  participleObjectTe: string | null;
  locationTe: string | null;
  timeTe: string | null;
  actionTe: string | null;
  participleTe: string | null;
  actorEn?: string | null;
  listenerEn?: string | null;
  objectEn?: string | null;
  participleObjectEn?: string | null;
  locationEn?: string | null;
  timeEn?: string | null;
  actionEn?: string | null;
  participleEn?: string | null;
  actorProvenance?: RoleProvenance;
  objectProvenance?: RoleProvenance;
  actionProvenance?: RoleProvenance;
  clauses?: ReconstructedClause[];
  dependencyGraph?: ClauseDependencyGraph;
  verifiedTokenCount?: number;
  weakInferenceTokenCount?: number;
  negated: boolean;
  resolvedPronouns: Array<{ token: string; resolvedToTe: string }>;
  usedContextRefs: string[];
  anvayaOrder: string[];
  knownRatio: number;
  hasUnresolvedNominative: boolean;
  ambiguousMultiNominative: boolean;
}

export interface QualityEvaluationResult {
  passed: boolean;
  status: TeluguSemanticStatus;
  confidence: number;
  reviewRequired: boolean;
  reasons: string[];
}

export interface TeluguSemanticRecord {
  kaanda: number;
  sarga: number;
  shloka: number;
  sourceSanskrit: string;
  teluguSemanticMeaning: string;
  outputType: TeluguOutputType;
  status: TeluguSemanticStatus;
  confidence: number;
  uncertainWords: string[];
  interpretationNotes: string;
  semanticEvidence: string[];
  grammarEvidence: string[];
  contextReferences: string[];
  generationMethod: string;
  reviewRequired: boolean;
}

export type SemanticOutputType = TeluguOutputType;
export type SemanticStatus = TeluguSemanticStatus;

export type CompleteMeaningTier =
  | "COMPLETE_VERIFIED"
  | "COMPLETE_HIGH_CONFIDENCE"
  | "COMPLETE_REVIEW_REQUIRED"
  | "PARTIAL"
  | "THEMATIC"
  | "UNRECOVERABLE";

export interface ClauseCoverageChecklist {
  essentialActionsRepresented: boolean;
  essentialSubjectsRepresented: boolean;
  importantObjectsRepresented: boolean;
  allMeaningfulClausesRepresented: boolean;
  negationPreserved: boolean;
  participlesPreserved: boolean;
  noInventedDetails: boolean;
  noUnrelatedContext: boolean;
}

export interface BilingualSemanticRecord {
  kaanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
  englishMeaning: string;
  englishOutputType: SemanticOutputType;
  englishStatus: SemanticStatus;
  englishConfidence: number;
  englishCompleteTier?: CompleteMeaningTier;
  teluguMeaning: string;
  teluguOutputType: SemanticOutputType;
  teluguStatus: SemanticStatus;
  teluguConfidence: number;
  teluguCompleteTier?: CompleteMeaningTier;
  uncertainWords: string[];
  semanticEvidence: string[];
  grammarEvidence: string[];
  contextReferences: string[];
  translationEngineVersion?: string;
  generationMethod?: string;
  supportingTokens?: string[];
  morphologyRef?: string;
  semanticRef?: string;
  clauseCoverageChecklist?: ClauseCoverageChecklist;
}

export interface InspectableTokenNode {
  surface: string;
  normalized: string;
  selectedPos: string;
  selectedVibhakti?: number;
  selectedLakara?: string;
  alternativeAnalyses: Array<{
    pos: string;
    vibhakti?: number;
    lakara?: string;
    confidence: number;
    source: string;
  }>;
  meaningEn: string | null;
  meaningTe: string | null;
  evidenceLevel: LexicalEvidenceLevel;
  confidence: number;
}

export interface InspectableSemanticGraph {
  coordinate: string;
  tokens: InspectableTokenNode[];
  subject: { sanskrit: string | null; en: string | null; te: string | null };
  predicate: { sanskrit: string | null; en: string | null; te: string | null };
  object: { sanskrit: string | null; en: string | null; te: string | null };
  modifiersAndTargets: Array<{
    modifier: string;
    targetRole: string;
    vibhakti?: number;
    meaningEn: string | null;
    meaningTe: string | null;
  }>;
  caseAndKaraka: Array<{
    token: string;
    vibhakti?: number;
    karaka?: string;
    meaningEn: string | null;
    meaningTe: string | null;
  }>;
  compounds: Array<{
    token: string;
    samasaType: string;
    parts: string[];
    meaningEn: string;
    meaningTe: string;
  }>;
  pronounReferences: Array<{ token: string; resolvedToTe: string }>;
  negationAndConditions: { negated: boolean; hasCondition: boolean; hasCause: boolean };
  similes: Array<{ target: string; marker: string; en: string | null; te: string | null }>;
  participialClauses: ReconstructedClause[];
  clauseRelationships: ClauseRelation[];
  anvayaOrder: string[];
  unresolvedAmbiguities: Array<{ token: string; reason: string }>;
  overallConfidence: number;
}

export interface TeacherShlokaGuide {
  coordinate: string;
  directMeaningTe: string;
  directMeaningEn: string;
  difficultPhrases: Array<{
    sanskrit: string;
    grammar: string;
    te: string;
    en: string;
  }>;
  phraseByPhrase?: Array<{
    sanskritPhrase: string;
    te: string;
    en: string;
  }>;
  anvayaAndGrammar: {
    anvayaOrder: string[];
    anvayaReadable: string;
    grammarNotesTe: string[];
    grammarNotesEn: string[];
  };
  teacherExplanationTe: string;
  teacherExplanationEn: string;
  lifeLessonTe: string | null;
  lifeLessonEn: string | null;
  semanticGraph: InspectableSemanticGraph;
}
