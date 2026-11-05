import { useEffect, useState } from "react";

function useObjectUrl(blob) {
  const [objectUrl, setObjectUrl] = useState({ blob: null, url: "" });
  const currentBlob = blob ?? null;

  useEffect(() => {
    if (!currentBlob) return undefined;

    let active = true;
    let url = "";
    Promise.resolve().then(() => {
      if (!active) return;
      url = URL.createObjectURL(currentBlob);
      setObjectUrl({ blob: currentBlob, url });
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [currentBlob]);

  return objectUrl.blob === currentBlob ? objectUrl.url : "";
}

export default useObjectUrl;
