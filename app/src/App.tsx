import { BrowserRouter, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import { AuthProvider, useAuth } from "./data/AuthProvider";
import { StoreProvider } from "./data/store";
import Feed from "./screens/Feed";
import MapView from "./screens/MapView";
import NewPost from "./screens/NewPost";
import PostDetail from "./screens/PostDetail";
import BoardDetail from "./screens/BoardDetail";
import Boards from "./screens/Boards";
import Notifications from "./screens/Notifications";
import PlaceDetail from "./screens/PlaceDetail";
import Profile from "./screens/Profile";
import UserProfile from "./screens/UserProfile";
import Login from "./screens/Login";
import PickUsername from "./screens/PickUsername";

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

function AppRoutes() {
  const { firebaseUser, trailUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-50">
        <p className="text-sm text-ink-400">Loading…</p>
      </div>
    );
  }

  if (!firebaseUser) return <Login />;
  if (!trailUser) return <PickUsername />;

  return (
    <StoreProvider authUser={trailUser}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Feed />} />
            <Route path="/map" element={<MapView />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/user/:id" element={<UserProfile />} />
            <Route path="/place/:latlng" element={<PlaceDetail />} />
            <Route path="/post/:id" element={<PostDetail />} />
            <Route path="/boards" element={<Boards />} />
            <Route path="/board/:id" element={<BoardDetail />} />
            <Route path="/new" element={<NewPost />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}
