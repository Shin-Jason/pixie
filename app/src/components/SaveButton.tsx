import { useState } from "react";
import BookmarkIcon from "./BookmarkIcon";
import BoardPicker from "./BoardPicker";
import { useStore } from "../data/store";

export default function SaveButton({
  postId,
  size = 20,
  showLabel = false,
}: {
  postId: string;
  size?: number;
  showLabel?: boolean;
}) {
  const { postIsSavedAnywhere } = useStore();
  const saved = postIsSavedAnywhere(postId);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`flex items-center gap-1.5 transition-colors ${
          saved ? "text-moss-700" : "hover:text-ink-900"
        }`}
        title={saved ? "Saved" : "Save"}
      >
        <BookmarkIcon filled={saved} size={size} />
        {showLabel && (
          <span className="font-medium">{saved ? "Saved" : "Save"}</span>
        )}
      </button>
      {open && (
        <BoardPicker postId={postId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
