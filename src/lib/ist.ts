// Dates on server-rendered pages: the server runs in UTC on Vercel, while every user is in India.
export const formatIst = (date: Date | string) =>
  `${new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;

// The same instant split for display: "Tue, 29 Sept" and "5:30 pm".
export const formatIstDay = (date: Date | string) =>
  new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
export const formatIstTime = (date: Date | string) =>
  new Date(date).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });

// Midnight IST today, as an instant: class lists start here, so today's classes still show.
export const startOfTodayIst = () => {
  const IST_MS = 330 * 60 * 1000;
  const day = 24 * 3600e3;
  return new Date(Math.floor((Date.now() + IST_MS) / day) * day - IST_MS);
};
