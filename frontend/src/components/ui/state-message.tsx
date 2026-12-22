interface StateMessageProps {
  title: string;
  description?: string;
  state: "loading" | "empty" | "error";
}

export function StateMessage({ title, description, state }: StateMessageProps) {
  return (
    <div
      aria-live={state === "error" ? "assertive" : "polite"}
      className={`state-message state-message--${state}`}
      role={state === "error" ? "alert" : "status"}
    >
      <p className="state-message__title">{title}</p>
      {description ? <p className="state-message__description">{description}</p> : null}
    </div>
  );
}
