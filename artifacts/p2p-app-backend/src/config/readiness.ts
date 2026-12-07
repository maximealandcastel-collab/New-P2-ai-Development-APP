let ready = false;

export const markReady = (): void => {
  ready = true;
};

export const isReady = (): boolean => ready;