// --- Enums ---

export type UserRole = "admin" | "teacher" | "student";
export type DocumentStatus = "pending" | "processing" | "completed" | "failed";
export type DocumentType = "pdf" | "text" | "md";

// --- Auth ---

export interface UserCreate {
    email: string;
    password: string;
    display_name?: string | null;
    invite_code: string;
}

export interface UserLogin {
    email: string;
    password: string;
}

export interface UserResponse {
    uid: string;
    email: string;
    email_verified: boolean;
    display_name?: string | null;
    photo_url?: string | null;
    provider_id: string;
    created_at: string;
    role?: UserRole | null;
}

export interface User {
    uid: string;
    email: string;
    email_verified: boolean;
    display_name?: string | null;
    photo_url?: string | null;
    provider_id: string;
    created_at: string;
    last_sign_in_at?: string | null;
    role?: UserRole | null;
}

export interface LoginTokens {
    access_token?: string;
    refresh_token: string;
    id_token: string;
    expires_in?: number;
    token_type?: string;
}

export interface LoginResponse {
    user: UserResponse;
    tokens: LoginTokens;
}

export interface RefreshTokenRequest {
    refresh_token: string;
}

export interface RefreshTokenResponse {
    id_token: string;
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
}

export interface PasswordResetRequest {
    email: string;
}

export interface PasswordResetConfirm {
    oob_code: string;
    new_password: string;
}

export interface UpdateProfileRequest {
    display_name?: string | null;
}

export interface SetRoleRequest {
    role: UserRole;
}

export interface MessageResponse {
    message: string;
}

export interface DashboardResponse {
    message: string;
}

// --- Documents ---

export interface DocumentMetadata {
    id: string;
    user_id: string;
    filename: string;
    file_type: DocumentType;
    file_size: number;
    chunks_count: number;
    status: DocumentStatus;
    created_at: string;
    updated_at?: string | null;
    error_message?: string | null;
    workspace_id?: string | null;
}

export interface Workspace {
    id: string;
    name: string;
    instructions: string;
    archived: boolean;
    is_default: boolean;
    created_at: string;
}

export interface NotebookPageSummary {
    id: string;
    workspace_id: string;
    parent_id: string | null;
    title: string;
    preview: string;
    icon: string | null;
    cover: string | null;
    pinned: boolean;
    version: number;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
    // Kept the same as a note in Obsidian
    obsidian: boolean;
    // Why it can only be edited in Obsidian
    read_only_reason: string | null;
}

export interface ObsidianLink {
    id: string;
    workspace_id: string;
    workspace_name: string;
    vault: string;
    folder: string;
    tutor: boolean;
    notes: number;
    last_sync: string | null;
    problems: { path: string; reason: string }[];
}

export interface NotebookPage extends NotebookPageSummary {
    content: unknown;
}

export interface DocumentResponse {
    id: string;
    message: string;
    document: DocumentMetadata;
}

export interface DocumentListResponse {
    documents: DocumentMetadata[];
    total: number;
}

export interface DocumentChunk {
    document_id: string;
    chunk_index: number;
    content: string;
    page?: number | null;
    embedding?: number[] | null;
}

export interface DocumentChunksResponse {
    document_id: string;
    chunks: DocumentChunk[];
    total: number;
}

export interface UploadError {
    filename: string;
    error: string;
}

export interface BatchUploadResponse {
    successful: DocumentResponse[];
    failed: UploadError[];
}

export interface UploadOptions {
    chunk_size?: number;   // default: 500
    chunk_overlap?: number; // default: 50
}

export interface HealthCheckResponse {
    redis_connected: boolean;
    embedding_model_loaded: boolean;
}

export interface FlashcardCitation {
    chunk_id: string;
    doc_id?: string | null;
    quote?: string | null;
    // Where a note citation came from; null/absent for the exam question bank
    filename?: string | null;
    page?: number | null;
    chunk_index?: number | null;
}

export interface Flashcard {
    card_id: string;
    user_id: string;
    concept_ids: string[];
    question: string;
    answer: string;
    explanation: string;
    concept_tags: string[];
    citations: FlashcardCitation[];
    created_at: string;
    // Local day this card is next due for review; null for cards made before scheduling (due now)
    due_day?: string | null;
    deck_id?: string | null;
    // The student changed a card they didn't write
    edited?: boolean;
}

export interface FlashcardText {
    question: string;
    answer: string;
    explanation: string;
    deck_id?: string;
}

export interface Deck {
    id: string;
    name: string;
    is_general: boolean;
    total: number;
    due: number;
}

export interface FlashcardDueResponse {
    cards: Flashcard[];
    due_total: number;
}

export type FlashcardReviewResult = "know" | "again";

export interface FlashcardReviewResponse {
    card_id: string;
    result: FlashcardReviewResult;
    review_count: number;
    due_day: string;
}

export interface FlashcardGenerateRequest {
    user_id?: string;
    topic?: string;
    goal?: string;
    genre: string;
    mode?: string;
    // Notebook text the cards must be about
    text?: string;
    deck_id?: string;
}

export interface FlashcardGenerateResponse {
    cards: Flashcard[];
}

export interface FlashcardListResponse {
    cards: Flashcard[];
    total: number;
}

export interface ChatSource {
    subject: string;
    topic_path: string[];
    content: string;
    doc_id?: string | null;
    // Where a note citation came from; null/absent for the exam question bank
    filename?: string | null;
    page?: number | null;
    chunk_index?: number | null;
}

// `available` is false once the student's document is deleted; unset for other sources
export type FavoriteSource = Partial<ChatSource> & { available?: boolean };

export interface FavoriteSummary {
    id: string;
    workspace_id: string;
    kind: "chat" | "passage";
    // "chat:<message id>" or "passage:<doc id>:<chunk index>"
    source_key: string;
    question: string | null;
    preview: string;
    sources: FavoriteSource[];
    created_at: string;
}

export interface Favorite extends FavoriteSummary {
    text: string;
}

export type AiAction = "explain" | "rewrite" | "shorten" | "example" | "translate" | "quiz" | "ask" | "write" | "diagram" | "fix";

// `label` is set for a saved chat answer, which has no document to open
export type AiSource = Partial<Pick<ChatSource, "doc_id" | "filename" | "page" | "chunk_index">> & { label?: string; quote?: string };

export interface AiMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
    sources: AiSource[];
    // New text for these blocks, to accept or dismiss; null for ordinary replies
    suggestion: { block_ids: string[]; original: string; status: "open" | "accepted" | "dismissed" } | null;
    created_at: string;
}

export interface AiThreadSummary {
    id: string;
    page_id: string;
    block_id: string | null;
    action: AiAction;
    about: string;
    updated_at: string;
}

export interface AiThread extends AiThreadSummary {
    // All of the text it's about; `about` is only its start
    text: string;
    messages: AiMessage[];
}

export interface ChatSessionCreateRequest {
    title?: string | null;
    message?: string | null;
}

export interface ChatSessionResponse {
    id: string;
    user_id: string;
    title: string;
    created_at: string;
    updated_at: string;
}

export interface ChatSessionListResponse {
    sessions: ChatSessionResponse[];
    next_cursor?: string | null;
    total: number;
}

export interface ChatMessageCreateRequest {
    content: string;
}

export interface ChatMessageResponse {
    id: string;
    session_id: string;
    role: "user" | "assistant" | "system";
    content: string;
    sources?: ChatSource[] | null;
    created_at: string;
}

export interface ChatMessageListResponse {
    messages: ChatMessageResponse[];
    next_cursor?: string | null;
    total: number;
}

// --- Quizzes ---

export type QuizDifficulty = "easy" | "medium" | "hard";

export interface QuizCitation {
    chunk_id: string;
    doc_id?: string | null;
    quote?: string | null;
    // Where a note citation came from; null/absent for the exam question bank
    filename?: string | null;
    page?: number | null;
    chunk_index?: number | null;
}

export interface QuizOption {
    id: string;
    text: string;
}

export interface QuizQuestion {
    id: string;
    question: string;
    options: QuizOption[];
}

export interface QuizGenerateRequest {
    topic: string;
    subject?: string | null;
    difficulty: QuizDifficulty;
    num_questions: number;
    // Notebook text the questions must be about
    text?: string;
}

export interface QuizSummary {
    id: string;
    title: string;
    topic: string;
    subject?: string | null;
    difficulty: QuizDifficulty;
    num_questions: number;
    created_at: string;
    attempts_count: number;
    best_score?: number | null;
    last_score?: number | null;
}

export interface QuizDetail extends QuizSummary {
    questions: QuizQuestion[];
}

export interface QuizListResponse {
    quizzes: QuizSummary[];
    total: number;
}

export interface QuizAttemptRequest {
    answers: Record<string, string>;
}

export interface QuizQuestionResult {
    question_id: string;
    question: string;
    options: QuizOption[];
    selected_option_id?: string | null;
    correct_option_id: string;
    is_correct: boolean;
    explanation: string;
    citations: QuizCitation[];
}

export interface QuizAttemptResponse {
    attempt_id: string;
    quiz_id: string;
    score: number;
    total: number;
    percentage: number;
    results: QuizQuestionResult[];
    created_at: string;
}

// --- Usage ---

export type UsageTask = "chat" | "flashcards" | "quizzes" | "notebook" | "mail" | "mail_check" | "upload";

export type UsageToday = { unlimited: boolean } & Record<UsageTask, { used: number; limit: number }>;

// --- Admin ---

export interface AdminOverview {
    spend_today: number;
    cap: number;
    active_users_today: number;
    paused: boolean;
}

export interface InviteCode {
    code: string;
    max_uses: number;
    used: number;
    expires_at: string | null;
    disabled: boolean;
    created_at: string;
}

export interface InviteCreateRequest {
    code?: string;
    max_uses: number;
    expires_at?: string;
}

export interface AdminUserRow {
    uid: string;
    email: string;
    display_name: string | null;
    role: UserRole | null;
    invite_code: string | null;
    blocked: boolean;
    messages: number;
    sets: number;
    uploads: number;
    spend: number;
}

// --- Exam plans ---

export interface ExamPlan {
    id: string;
    name: string;
    exam_date: string;
    doc_ids: string[];
    total_sections: number;
    covered_sections: number;
    days_left: number;
    todays_share: number;
    behind: boolean;
    done_today: boolean;
    finished: boolean;
    exam_passed: boolean;
    due_today: number;
}

export interface ExamPlanCreateRequest {
    name: string;
    exam_date: string;
    doc_ids: string[];
}

// --- Calendar ---

export type CalendarColor = "violet" | "blue" | "teal" | "green" | "amber" | "orange" | "rose" | "slate";

export interface StudentCalendar {
    id: string;
    name: string;
    color: CalendarColor;
}

export interface CalendarRepeat {
    freq: "daily" | "weekly" | "monthly";
    interval: number;
    weekdays: number[]; // 0 is Monday
    until: string | null;
    count: number | null;
}

// Times are local to `timezone`: "2026-12-21T09:00", or "2026-12-21" for an all-day event, whose end is the day after its last one
export interface CalendarEventFields {
    calendar_id: string;
    title: string;
    location: string;
    notes: string;
    page_id: string | null;
    all_day: boolean;
    start: string;
    end: string;
    timezone: string;
    repeat: CalendarRepeat | null;
    reminders: number[];
}

// One occurrence of an event
export interface CalendarEvent extends CalendarEventFields {
    id: string;
    day: string;
    version: number;
    series_id: string | null;
    starts_at: string;
    ends_at: string;
    page: { id: string; title: string; workspace_id: string; workspace_name: string } | null;
}

export type ChangeScope = "this" | "following" | "all";

export interface CalendarLayers {
    exams: { day: string; name: string }[];
    homework: Pick<Homework, "id" | "title" | "course" | "link" | "due_at" | "status" | "column">[];
    tasks: { id: string; title: string; day: string; column: BoardColumn }[];
    due: { day: string; count: number }[];
    quizzes: { day: string; quiz_id: string; title: string; percentage: number }[];
    reviewed: { day: string; count: number }[];
}

export interface EventReminder {
    key: string;
    at: string;
    title: string;
    location: string;
    all_day: boolean;
    starts_at: string;
    day: string;
}

// --- Integrations and mail ---

export interface IntegrationPermissions {
    find_events: boolean;
    organise: boolean;
    send: boolean;
}

export interface Integration {
    provider: "gmail";
    // False when this server has no Google settings
    available: boolean;
    status: "disconnected" | "connected" | "reconnect";
    address: string | null;
    permissions: IntegrationPermissions;
    // Whether Google has allowed changing mail
    can_organise: boolean;
}

export interface ClassroomSettings {
    announcements: boolean;
    // Minutes before homework is due; 0 is off
    remind_minutes: 0 | 60 | 1440 | 2880;
}

export interface ClassroomConnection {
    provider: "classroom";
    available: boolean;
    status: "disconnected" | "connected" | "reconnect";
    address: string | null;
    settings: ClassroomSettings;
    // Whether Google has allowed reading announcements
    can_announce: boolean;
}

export interface Integrations {
    gmail: Integration;
    classroom: ClassroomConnection;
}

export interface Disconnected {
    // False if Google wasn't told; everything kept here is deleted either way
    revoked: boolean;
    // Google wasn't told because the other Google service uses the same account
    shared: boolean;
}

export interface ClassroomFile {
    title: string;
    link: string | null;
}

export interface Homework {
    id: string;
    title: string;
    text: string;
    course: string;
    link: string | null;
    files: ClassroomFile[];
    late: boolean;
    due_at: string | null;
    posted_at: string | null;
    // What Google Classroom says
    status: "todo" | "missing" | "done";
    // Where it is on the task board
    column: BoardColumn;
}

export type BoardColumn = "todo" | "doing" | "done";

export interface TaskFields {
    title: string;
    notes: string;
    checklist: { text: string; done: boolean }[];
    due_day: string | null;
    due_time: string | null;
    // Minutes before it's due; 0 is off
    remind_minutes: 0 | 60 | 1440 | 2880;
    column: BoardColumn;
}

export interface Task extends TaskFields {
    id: string;
    due_at: string | null;
    created_at: string;
}

export interface Board {
    tasks: Task[];
    homework: Homework[];
}

export interface Announcement {
    id: string;
    text: string;
    course: string;
    link: string | null;
    files: ClassroomFile[];
    posted_at: string;
}

export interface MailFinding {
    id: string;
    title: string;
    kind: "exam" | "deadline" | "class" | "event";
    // The mail moves or cancels something
    change: boolean;
    day: string;
    start: string | null;
    end: string | null;
    location: string;
    quote: string;
    sender: string;
    subject: string;
    in_calendar: boolean;
    in_knowledge_base: boolean;
}

export interface MailAction {
    id: string;
    kind: "archive" | "mark_read" | "mark_unread" | "label" | "reply" | "new_mail";
    status: "done" | "undoing" | "undone" | "pending" | "sending" | "sent" | "drafted" | "discarded" | "unknown";
    count: number | null;
    label: string | null;
    to: string | null;
    subject: string | null;
    body: string | null;
    created_at: string;
}

export interface MailAnswer {
    answer: string;
    looked_at: number;
    actions: MailAction[];
    notes: string[];
}

// GET /progress also returns the old game's ranks and badges, which no screen uses
export type StudyGoal = {
    key: string;
    title: string;
    goal: number;
    progress: number;
    done: boolean;
};

export type StudyProgress = {
    streak: { current: number; longest: number; today_done: boolean };
    missions: StudyGoal[];
};
