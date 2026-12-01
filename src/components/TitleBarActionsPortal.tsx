import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Renders page-specific search/filter actions inside the custom titlebar. */
const TitleBarActionsPortal: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setTarget(document.getElementById('titlebar-page-actions'));
  }, []);

  if (!target) return null;
  return createPortal(children, target);
};

export default TitleBarActionsPortal;
