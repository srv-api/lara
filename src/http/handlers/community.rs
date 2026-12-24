use laravel::auth::{Auth, Authenticated};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{CommunityComment, CommunityCommentVote, CommunityPost, CommunityPostVote, User};

const CATEGORIES: [&str; 6] = [
    "Discussion",
    "Showcase",
    "Ask petcah",
    "Feedback",
    "Tips & Tricks",
    "General",
];

#[laravel::input]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, min_length(3), max_length(255))]
    pub title: String,
    #[validate(required, max_length(50))]
    pub category: String,
    #[validate(required, min_length(5), max_length(10000))]
    pub body: String,
}

pub async fn index() -> laravel::Result<Page> {
    let posts = CommunityPost::query()
        .order_by(CommunityPost::score.desc())
        .order_by(CommunityPost::created_at.desc())
        .limit(50)
        .get()
        .await?;

    Ok(inertia::render(
        "Community/Index",
        props! { posts, categories => CATEGORIES },
    ))
}

pub async fn create_page() -> Page {
    inertia::render("Community/Create", props! { categories => CATEGORIES })
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    if !CATEGORIES.contains(&input.category.as_str()) {
        return Err(laravel::abort(422));
    }

    let title_slug = input
        .title
        .to_lowercase()
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() {
                character
            } else {
                '-'
            }
        })
        .collect::<String>()
        .split('-')
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join("-");
    let suffix = laravel::str::uuid().to_string();
    let slug = format!(
        "{}-{}",
        if title_slug.is_empty() { "post" } else { &title_slug },
        &suffix[..8]
    );

    let post = create!(CommunityPost {
        id: crate::support::ids::next_id("community_posts").await?,
        user_id: user.id,
        title: input.title,
        slug: slug.clone(),
        body: input.body,
        category: input.category,
    })
    .await?;

    Ok(Redirect::to(format!("/community/post/{}", post.slug)))
}

pub async fn show(Params(slug): Params<String>, auth: Auth<User>) -> laravel::Result<Page> {
    let mut post = CommunityPost::query()
        .filter(CommunityPost::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;

    let comments = CommunityComment::query()
        .filter(CommunityComment::post_id.eq(post.id.clone()))
        .order_by(CommunityComment::score.desc())
        .order_by(CommunityComment::created_at)
        .limit(100)
        .get()
        .await?;

    update!(post {
        views_count: post.views_count + 1
    })
    .await?;

    let viewer = auth.user().await?;
    let is_authenticated = viewer.is_some();
    let viewer_id = viewer.as_ref().map(|user| user.id.clone());
    let can_delete_post = viewer
        .as_ref()
        .is_some_and(|user| user.id == post.user_id || user.role == "superadmin");
    let is_superadmin = viewer.as_ref().is_some_and(|user| user.role == "superadmin");
    Ok(inertia::render(
        "Community/Show",
        props! { post, comments, is_authenticated, viewer_id, can_delete_post, is_superadmin },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct VoteForm {
    #[validate(required)]
    pub vote: String,
}

pub async fn vote_post(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<VoteForm>,
) -> laravel::Result<Redirect> {
    let direction = match form.vote.as_str() {
        "1" => 1i8,
        "-1" => -1i8,
        _ => return Err(laravel::abort(422)),
    };
    let mut post = CommunityPost::query()
        .filter(CommunityPost::slug.eq(slug.clone()))
        .first()
        .await?
        .or_abort(404)?;
    let existing = CommunityPostVote::query()
        .filter(CommunityPostVote::post_id.eq(post.id.clone()) & CommunityPostVote::user_id.eq(user.id.clone()))
        .first()
        .await?;
    let old = existing.as_ref().map(|vote| vote.vote);
    let new = if old == Some(direction) { None } else { Some(direction) };
    match (existing, new) {
        (Some(mut vote), Some(value)) => {
            update!(vote { vote: value }).await?;
        }
        (Some(vote), None) => {
            vote.delete().await?;
        }
        (None, Some(value)) => {
            create!(CommunityPostVote {
                id: crate::support::ids::next_id("community_post_votes").await?,
                post_id: post.id.clone(),
                user_id: user.id.clone(),
                vote: value
            })
            .await?;
        }
        (None, None) => {}
    }
    let up = i32::from(new == Some(1)) - i32::from(old == Some(1));
    let down = i32::from(new == Some(-1)) - i32::from(old == Some(-1));
    update!(post {
        score: post.score + up - down,
        upvotes_count: post.upvotes_count + up,
        downvotes_count: post.downvotes_count + down
    })
    .await?;
    Ok(Redirect::to(format!("/community/post/{slug}")))
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewComment {
    #[validate(required, min_length(1), max_length(5000))]
    pub body: String,
}

pub async fn store_comment(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<NewComment>,
) -> laravel::Result<Redirect> {
    let mut post = CommunityPost::query()
        .filter(CommunityPost::slug.eq(slug.clone()))
        .first()
        .await?
        .or_abort(404)?;
    create!(CommunityComment {
        id: crate::support::ids::next_id("community_comments").await?,
        post_id: post.id.clone(),
        user_id: user.id.clone(),
        body: form.body
    })
    .await?;
    update!(post {
        comments_count: post.comments_count + 1
    })
    .await?;
    Ok(Redirect::to(format!("/community/post/{slug}")))
}

#[laravel::input]
#[validate(authenticated)]
pub struct CommentVoteForm {
    #[validate(required)]
    pub vote: String,
}

pub async fn vote_comment(
    Params(id): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<CommentVoteForm>,
) -> laravel::Result<Redirect> {
    let direction = match form.vote.as_str() {
        "1" => 1i8,
        "-1" => -1i8,
        _ => return Err(laravel::abort(422)),
    };
    let mut comment = CommunityComment::query()
        .filter(CommunityComment::id.eq(id))
        .first()
        .await?
        .or_abort(404)?;
    let post = CommunityPost::query()
        .filter(CommunityPost::id.eq(comment.post_id.clone()))
        .first()
        .await?
        .or_abort(404)?;
    let existing = CommunityCommentVote::query()
        .filter(
            CommunityCommentVote::comment_id.eq(comment.id.clone())
                & CommunityCommentVote::user_id.eq(user.id.clone()),
        )
        .first()
        .await?;
    let old = existing.as_ref().map(|vote| vote.vote);
    let new = if old == Some(direction) { None } else { Some(direction) };
    match (existing, new) {
        (Some(mut vote), Some(value)) => {
            update!(vote { vote: value }).await?;
        }
        (Some(vote), None) => {
            vote.delete().await?;
        }
        (None, Some(value)) => {
            create!(CommunityCommentVote {
                id: crate::support::ids::next_id("community_comment_votes").await?,
                comment_id: comment.id.clone(),
                user_id: user.id.clone(),
                vote: value
            })
            .await?;
        }
        (None, None) => {}
    }
    let up = i32::from(new == Some(1)) - i32::from(old == Some(1));
    let down = i32::from(new == Some(-1)) - i32::from(old == Some(-1));
    update!(comment {
        score: comment.score + up - down,
        upvotes_count: comment.upvotes_count + up,
        downvotes_count: comment.downvotes_count + down
    })
    .await?;
    Ok(Redirect::to(format!("/community/post/{}", post.slug)))
}

pub async fn destroy_post(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let post = CommunityPost::query()
        .filter(CommunityPost::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    if post.user_id != user.id && user.role != "superadmin" {
        return Err(laravel::abort(404));
    }
    post.delete().await?;
    Ok(Redirect::to("/community"))
}

pub async fn destroy_comment(
    Params(id): Params<String>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let comment = CommunityComment::query()
        .filter(CommunityComment::id.eq(id))
        .first()
        .await?
        .or_abort(404)?;
    let mut post = CommunityPost::query()
        .filter(CommunityPost::id.eq(comment.post_id.clone()))
        .first()
        .await?
        .or_abort(404)?;
    if comment.user_id != user.id && post.user_id != user.id && user.role != "superadmin" {
        return Err(laravel::abort(404));
    }
    let slug = post.slug.clone();
    comment.delete().await?;
    update!(post {
        comments_count: post.comments_count.saturating_sub(1)
    })
    .await?;
    Ok(Redirect::to(format!("/community/post/{slug}")))
}
