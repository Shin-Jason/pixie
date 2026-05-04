import { BrowserRouter, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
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

export default function App() {
  return (
    <StoreProvider>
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
