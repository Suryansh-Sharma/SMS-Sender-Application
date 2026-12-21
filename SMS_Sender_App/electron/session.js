let currentUser = null;

export const setUser = (user) => {
  currentUser = user;
};

export const getUser = () => currentUser;

export const clearUser = () => {
  currentUser = null;
};

export const requireLogin = () => {
  const user = getUser();
  if (!user) {
    throw new Error("Not allowed");
  }
  return user;
};

export const requireAdmin = () => {
  if (requireLogin().role !== "ADMIN") {
    throw new Error("Not allowed");
  }
};
