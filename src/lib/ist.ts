// Dates on server-rendered pages: the server runs in UTC on Vercel, while every user is in India.
export const formatIst = (date: Date | string) =>
  `${new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;

// The same instant split for display: "Tue, 29 Sept" and "5:30 pm".
export const formatIstDay = (date: Date | string) =>
  new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
export const formatIstTime = (date: Date | string) =>
  new Date(date).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
