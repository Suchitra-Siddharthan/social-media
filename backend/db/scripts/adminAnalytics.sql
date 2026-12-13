-- Functions used by the admin dashboard to select top community records.
CREATE OR REPLACE FUNCTION Get_User_With_Max_Popularity
RETURN NUMBER
IS
    v_user_id NUMBER;
BEGIN
    SELECT UserID INTO v_user_id
    FROM (
        SELECT UserID
        FROM Users
        ORDER BY NVL(PopularityScore, 0) DESC, UserID ASC
    )
    WHERE ROWNUM = 1;
    RETURN v_user_id;
EXCEPTION
    WHEN NO_DATA_FOUND THEN RETURN NULL;
END Get_User_With_Max_Popularity;
/

CREATE OR REPLACE FUNCTION Get_Post_With_Max_Engagement
RETURN NUMBER
IS
    v_post_id NUMBER;
BEGIN
    SELECT PostID INTO v_post_id
    FROM (
        SELECT PostID
        FROM Post
        ORDER BY NVL(EngagementRate, 0) DESC, LikesCount DESC,
                 CommentsCount DESC, PostID ASC
    )
    WHERE ROWNUM = 1;
    RETURN v_post_id;
EXCEPTION
    WHEN NO_DATA_FOUND THEN RETURN NULL;
END Get_Post_With_Max_Engagement;
/
