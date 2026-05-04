import { BrowserRouter, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import { StoreProvider } from "./data/store";
import Feed from "./screens/Feed";
import MapView from "./screens/MapView";
import NewPost from "./screens/NewPost";
import PostDetail from "./screens/PostDetail";
import Profile from "./screens/Profile";

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Feed />} />
            <Route path="/map" element={<MapView />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/post/:id" element={<PostDetail />} />
            <Route path="/new" element={<NewPost />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}
