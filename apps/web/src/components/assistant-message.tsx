import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./assistant-message.module.css";

export function AssistantMessage({ text }: { text: string }) {
  return (
    <article className={`stream-row ${styles.answer}`}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children }) =>
            href && /^https?:\/\//i.test(href) ? (
              <a target="_blank" rel="noopener noreferrer" href={href}>
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
          img: ({ alt }) => <>{alt}</>,
          input: ({ checked }) => (
            <input type="checkbox" checked={checked} disabled />
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {text}
      </Markdown>
    </article>
  );
}
