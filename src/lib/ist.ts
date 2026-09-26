// Dates on server-rendered pages: the server runs in UTC on Vercel, while every user is in India.
export const formatIst = (date: Date | string) =>
  `${new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;
