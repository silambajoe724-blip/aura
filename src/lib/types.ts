/* ------------------------------------------------------------------ */
/*  Nexus types                                                       */
/* ------------------------------------------------------------------ */

export type AgentMode =
  | "general"
  | "research"
  | "code"
  | "writer"
  | "analyst"
  | "creative";

export interface ModelOption {
  id: string;
  label: string;
  provider: "anthropic" | "openai";
  description: string;
}

export const MODELS: ModelOption[] = [
  {
    id: "claude-3-5-sonnet-latest",
    label: "Claude 3.5 Sonnet",
    provider: "anthropic",
    description: "Best balance of speed and intelligence",
  },
  {
    id: "claude-3-5-haiku-latest",
    label: "Claude 3.5 Haiku",
    provider: "anthropic",
    description: "Fastest responses, great for simple tasks",
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    description: "OpenAI's most capable model",
  },
  {
    id: "gpt-4o-mini",
    label: "GPT-4o Mini",
    provider: "openai",
    description: "Fast and affordable",
  },
];

export interface AgentModeConfig {
  id: AgentMode;
  label: string;
  icon: string;
  description: string;
  color: string;
}

export const AGENT_MODES: AgentModeConfig[] = [
  {
    id: "general",
    label: "General",
    icon: "Sparkles",
    description: "All-purpose AI assistant",
    color: "text-blue-400",
  },
  {
    id: "research",
    label: "Research",
    icon: "Search",
    description: "Deep research with citations",
    color: "text-emerald-400",
  },
  {
    id: "code",
    label: "Code",
    icon: "Code2",
    description: "Code generation & debugging",
    color: "text-orange-400",
  },
  {
    id: "writer",
    label: "Writer",
    icon: "PenTool",
    description: "Content creation & editing",
    color: "text-purple-400",
  },
  {
    id: "analyst",
    label: "Analyst",
    icon: "BarChart3",
    description: "Data analysis & insights",
    color: "text-cyan-400",
  },
  {
    id: "creative",
    label: "Creative",
    icon: "Lightbulb",
    description: "Brainstorming & ideation",
    color: "text-yellow-400",
  },
];

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model: string;
  agent_mode: AgentMode;
  pinned: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  user_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  model: string | null;
  agent_mode: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface UserPreferences {
  user_id: string;
  default_model: string;
  custom_instructions: string | null;
  theme: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  energy_level: number;
  created_at: string;
}

export interface TemplateItem {
  id: string;
  title: string;
  prompt: string;
  mode: AgentMode;
  icon: string;
}

export const TEMPLATES: TemplateItem[] = [
  {
    id: "research-report",
    title: "Research Report",
    prompt: "Research and create a comprehensive report on: ",
    mode: "research",
    icon: "FileText",
  },
  {
    id: "code-review",
    title: "Code Review",
    prompt: "Review this code for bugs, performance issues, and best practices:\n\n```\n",
    mode: "code",
    icon: "Code2",
  },
  {
    id: "blog-post",
    title: "Blog Post",
    prompt: "Write a professional blog post about: ",
    mode: "writer",
    icon: "PenTool",
  },
  {
    id: "data-analysis",
    title: "Data Analysis",
    prompt: "Analyze the following data and provide insights:\n\n",
    mode: "analyst",
    icon: "BarChart3",
  },
  {
    id: "brainstorm",
    title: "Brainstorm Ideas",
    prompt: "Help me brainstorm creative ideas for: ",
    mode: "creative",
    icon: "Lightbulb",
  },
  {
    id: "explain-concept",
    title: "Explain Concept",
    prompt: "Explain this concept in simple terms with examples: ",
    mode: "general",
    icon: "BookOpen",
  },
  {
    id: "email-draft",
    title: "Draft Email",
    prompt: "Draft a professional email for the following situation: ",
    mode: "writer",
    icon: "Mail",
  },
  {
    id: "debug-code",
    title: "Debug Code",
    prompt: "Help me debug this code. Here's the error and code:\n\n",
    mode: "code",
    icon: "Bug",
  },
  {
    id: "compare-options",
    title: "Compare Options",
    prompt: "Compare and contrast the following options with pros/cons: ",
    mode: "analyst",
    icon: "GitCompare",
  },
  {
    id: "marketing-copy",
    title: "Marketing Copy",
    prompt: "Write compelling marketing copy for: ",
    mode: "creative",
    icon: "Megaphone",
  },
  {
    id: "project-plan",
    title: "Project Plan",
    prompt: "Create a detailed project plan for: ",
    mode: "general",
    icon: "ClipboardList",
  },
  {
    id: "translate",
    title: "Translate",
    prompt: "Translate the following text accurately: ",
    mode: "general",
    icon: "Languages",
  },
];
