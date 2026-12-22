import { formatFullDate, formatPostDate } from "@/data/site";

/**
 * A date shown as "March 2026", with the full day for machines. `full` shows
 * the day too ("March 12, 2026").
 */
const PostDate = ({ date, full = false }: { date: string; full?: boolean }) => (
  <time dateTime={date}>{full ? formatFullDate(date) : formatPostDate(date)}</time>
);

export default PostDate;
