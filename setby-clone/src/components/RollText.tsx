type RollTextProps = {
  text: string;
};

/**
 * Two stacked copies of a label inside an overflow mask.
 * The CSS slides the track up on hover (`.roll:hover .roll__track`).
 */
export default function RollText({ text }: RollTextProps) {
  return (
    <span data-text={text}>
      <span className="roll__track">
        <span>{text}</span>
        <span aria-hidden="true">{text}</span>
      </span>
    </span>
  );
}
