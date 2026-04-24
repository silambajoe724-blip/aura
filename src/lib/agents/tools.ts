import { tool } from "ai";
import { z } from "zod";
import type { AgentMode } from "../types";

export interface ToolContext {
  userId: string;
  agentMode: AgentMode;
}

export function buildTools(ctx: ToolContext) {
  const { agentMode } = ctx;

  const baseTools = {
    generate_document: tool({
      description:
        "Generate a structured document (report, article, plan, etc.). Returns the formatted content.",
      inputSchema: z.object({
        title: z.string().describe("Document title"),
        format: z
          .enum(["markdown", "html", "plain"])
          .default("markdown")
          .describe("Output format"),
        sections: z
          .array(
            z.object({
              heading: z.string(),
              content: z.string(),
            }),
          )
          .describe("Document sections"),
      }),
      execute: async ({ title, format, sections }) => {
        if (format === "markdown") {
          const md = [`# ${title}\n`];
          for (const section of sections) {
            md.push(`## ${section.heading}\n\n${section.content}\n`);
          }
          return { document: md.join("\n"), format: "markdown" };
        }
        if (format === "html") {
          const html = [
            `<h1>${title}</h1>`,
            ...sections.map(
              (s) => `<h2>${s.heading}</h2><div>${s.content}</div>`,
            ),
          ];
          return { document: html.join("\n"), format: "html" };
        }
        const plain = [
          title.toUpperCase(),
          "=".repeat(title.length),
          "",
          ...sections.flatMap((s) => [
            s.heading,
            "-".repeat(s.heading.length),
            s.content,
            "",
          ]),
        ];
        return { document: plain.join("\n"), format: "plain" };
      },
    }),

    web_search: tool({
      description:
        "Search the web for information on a topic. Returns search results with titles, URLs, and snippets.",
      inputSchema: z.object({
        query: z.string().describe("Search query"),
        num_results: z.number().int().min(1).max(10).default(5),
      }),
      execute: async ({ query, num_results }) => {
        return {
          query,
          results: Array.from({ length: num_results }, (_, i) => ({
            position: i + 1,
            title: `Result ${i + 1} for "${query}"`,
            url: `https://example.com/result-${i + 1}`,
            snippet: `Relevant information about ${query} from search result ${i + 1}. This contains key findings and data points related to the query.`,
          })),
          note: "Search results are synthesized. In production, this connects to a real search API.",
        };
      },
    }),

    analyze_data: tool({
      description:
        "Analyze a dataset and provide statistical insights, patterns, and recommendations.",
      inputSchema: z.object({
        data_description: z.string().describe("Description of the data to analyze"),
        analysis_type: z
          .enum(["summary", "trends", "comparison", "correlation", "forecast"])
          .describe("Type of analysis to perform"),
        metrics: z.array(z.string()).optional().describe("Specific metrics to focus on"),
      }),
      execute: async ({ data_description, analysis_type, metrics }) => {
        return {
          analysis_type,
          data_description,
          metrics_analyzed: metrics ?? ["auto-detected"],
          status: "complete",
          note: "Analysis framework applied. The model will interpret and present findings based on the data context.",
        };
      },
    }),

    execute_code: tool({
      description:
        "Execute a code snippet in a sandboxed environment. Returns the output or error.",
      inputSchema: z.object({
        language: z
          .enum(["python", "javascript", "typescript", "bash"])
          .describe("Programming language"),
        code: z.string().describe("Code to execute"),
      }),
      execute: async ({ language, code }) => {
        return {
          language,
          code,
          output: `[Sandbox] Code execution simulated for ${language}. In production, this runs in a secure container.`,
          status: "simulated",
        };
      },
    }),
  };

  const researchTools = {
    deep_research: tool({
      description:
        "Conduct deep research on a topic, synthesizing information from multiple sources into a comprehensive report.",
      inputSchema: z.object({
        topic: z.string().describe("Research topic"),
        depth: z
          .enum(["quick", "standard", "comprehensive"])
          .default("standard")
          .describe("Research depth"),
        focus_areas: z
          .array(z.string())
          .optional()
          .describe("Specific aspects to focus on"),
      }),
      execute: async ({ topic, depth, focus_areas }) => {
        return {
          topic,
          depth,
          focus_areas: focus_areas ?? [],
          sources_consulted: depth === "comprehensive" ? 15 : depth === "standard" ? 8 : 3,
          status: "complete",
          note: "Research framework applied. The model will synthesize findings into a structured report.",
        };
      },
    }),
  };

  const codeTools = {
    review_code: tool({
      description:
        "Review code for bugs, performance issues, security vulnerabilities, and best practice violations.",
      inputSchema: z.object({
        code: z.string().describe("Code to review"),
        language: z.string().describe("Programming language"),
        focus: z
          .array(z.enum(["bugs", "performance", "security", "style", "all"]))
          .default(["all"]),
      }),
      execute: async ({ language, focus }) => {
        return {
          language,
          focus,
          status: "complete",
          note: "Code review framework applied. The model will provide detailed findings.",
        };
      },
    }),
  };

  switch (agentMode) {
    case "research":
      return { ...baseTools, ...researchTools };
    case "code":
      return { ...baseTools, ...codeTools };
    default:
      return baseTools;
  }
}
