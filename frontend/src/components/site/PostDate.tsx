import { formatPostDate } from "@/data/site";

/** A date shown as "March 2026", with the full day for machines. */
const PostDate = ({ date }: { date: string }) => (
  <time dateTime={date}>{formatPostDate(date)}</time>
);

export default PostDate;
