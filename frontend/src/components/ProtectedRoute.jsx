import { Navigate, Outlet, useLocation } from "react-router";

// Guard component that allows access to child routes only when a JWT token is stored
const ProtectedRoute = () => {
  const location = useLocation();
  const token = localStorage.getItem("token");

  if (!token) {
    // Redirect unauthenticated users to /login and remember where they tried to go
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Render the matched protected child route
  return <Outlet />;
};

export default ProtectedRoute;
