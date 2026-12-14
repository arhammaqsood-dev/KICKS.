
export default function handler(req: any, res: any) {
  return res.status(200).json({
    success: true,
    message: "KICKS API is running",
    route: "/api/health"
  });
}
